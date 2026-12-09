#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { DeskJockeyStack } from '../lib/desk-jockey-stack';

const app = new cdk.App();

// The account comes from the deploy environment, never from source: this repo is public.
new DeskJockeyStack(app, 'DeskJockeyStack', {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: 'us-west-2' },
  aliasRecords: app.node.tryGetContext('deskJockey:aliasRecords') === true,
});
