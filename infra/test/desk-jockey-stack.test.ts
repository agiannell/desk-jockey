// @vitest-environment node
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import * as cdk from 'aws-cdk-lib/core';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { CloudAssembly } from 'aws-cdk-lib/cx-api';
import { API_PATHS, DeskJockeyStack, REALTIME_PATH, SITE_DOMAIN, UPLOADS_PATH } from '../lib/desk-jockey-stack';

afterAll(() => CloudAssembly.cleanupTemporaryDirectories());

// A stand-in for build/, so the tests don't need a frontend build.
const webDist = mkdtempSync(path.join(tmpdir(), 'desk-jockey-web-'));
writeFileSync(path.join(webDist, 'index.html'), '<!doctype html>');

// A fake account: with no cached context CDK substitutes a dummy hosted zone,
// so nothing here touches AWS.
function synth(aliasRecords: boolean) {
  const app = new cdk.App({ context: { webDist } });
  const stack = new DeskJockeyStack(app, 'DeskJockeyStack', {
    env: { account: '111111111111', region: 'us-west-2' },
    aliasRecords,
  });
  return Template.fromStack(stack);
}

const template = synth(false);

type Behavior = { PathPattern: string; AllowedMethods?: string[]; FunctionAssociations?: unknown[] };

function cacheBehaviors(): Behavior[] {
  const [distribution] = Object.values(template.findResources('AWS::CloudFront::Distribution'));
  return distribution.Properties.DistributionConfig.CacheBehaviors;
}

describe('database', () => {
  it('keeps the DSQL cluster if the stack is deleted', () => {
    template.hasResource('AWS::DSQL::Cluster', {
      DeletionPolicy: 'Retain',
      Properties: Match.objectLike({ DeletionProtectionEnabled: true }),
    });
  });
});

describe('realtime', () => {
  it('expires room state on its own', () => {
    template.hasResourceProperties('AWS::DynamoDB::GlobalTable', {
      TimeToLiveSpecification: { AttributeName: 'expiresAt', Enabled: true },
    });
  });

  it('names the WebSocket stage after its CloudFront path', () => {
    template.hasResourceProperties('AWS::ApiGatewayV2::Stage', { StageName: REALTIME_PATH });
  });

  it('routes connect, disconnect and every message', () => {
    for (const routeKey of ['$connect', '$disconnect', '$default']) {
      template.hasResourceProperties('AWS::ApiGatewayV2::Route', { RouteKey: routeKey });
    }
  });
});

describe('site', () => {
  it('serves the app on its own domain', () => {
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({ Aliases: [SITE_DOMAIN] }),
    });
  });

  it('sends every API path to the API without caching, passing on the browser\'s host', () => {
    const apiBehaviors = cacheBehaviors().filter(behavior => API_PATHS.includes(behavior.PathPattern));

    expect(apiBehaviors.map(behavior => behavior.PathPattern).sort()).toEqual([...API_PATHS].sort());
    for (const behavior of apiBehaviors) {
      expect(behavior.AllowedMethods).toContain('POST');
      expect(behavior.FunctionAssociations).toHaveLength(1);
    }
  });

  it('passes WebSocket connections through on its own path', () => {
    expect(cacheBehaviors().map(behavior => behavior.PathPattern)).toContain(`/${REALTIME_PATH}`);
  });
});

describe('uploads', () => {
  it('keeps the uploads bucket private and retained', () => {
    const buckets = Object.values(template.findResources('AWS::S3::Bucket', {
      Properties: { CorsConfiguration: Match.anyValue() },
    }));

    expect(buckets).toHaveLength(1);
    expect(buckets[0].DeletionPolicy).toBe('Retain');
    expect(buckets[0].Properties.PublicAccessBlockConfiguration).toEqual({
      BlockPublicAcls: true,
      BlockPublicPolicy: true,
      IgnorePublicAcls: true,
      RestrictPublicBuckets: true,
    });
  });

  it('serves uploads through CloudFront', () => {
    expect(cacheBehaviors().map(behavior => behavior.PathPattern)).toContain(`/${UPLOADS_PATH}/*`);
  });
});

describe('DNS', () => {
  it('leaves the hand-made record alone until cutover', () => {
    template.resourceCountIs('AWS::Route53::RecordSet', 0);
  });

  it('points the domain at CloudFront after cutover', () => {
    const cutover = synth(true);

    cutover.resourceCountIs('AWS::Route53::RecordSet', 2);
    cutover.hasResourceProperties('AWS::Route53::RecordSet', { Name: `${SITE_DOMAIN}.`, Type: 'AAAA' });
  });
});
