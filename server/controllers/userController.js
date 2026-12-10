const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const DEFAULT_PIC = 'https://unlocked-default-pic.s3-us-west-1.amazonaws.com/default-profile-pic.svg';

// Credentials come from the AWS profile locally and the Lambda's role in AWS.
const s3 = new S3Client({ region: 'us-west-2', requestChecksumCalculation: 'WHEN_REQUIRED' });

module.exports = {
  // The bucket is private; CloudFront serves its uploads/ prefix at /uploads/ on the
  // site, so the stored URL is a path that works on every host.
  getSignedUpload: async (req, res) => {
    const { uploadsBucket } = req.app.get('config');
    const fileName = req.query['file-name'];
    const putObject = new PutObjectCommand({
      Bucket: uploadsBucket,
      Key: `uploads/${fileName}`,
      ContentType: req.query['file-type'],
    });

    const signedRequest = await getSignedUrl(s3, putObject, { expiresIn: 60 });

    res.send({ signedRequest, url: `/uploads/${fileName}` });
  },

  createUser: async (req, res) => {
    const { displayName, email, profilePic, playlist_uri } = req.body;
    const db = req.app.get('db');

    const [user] = await db.users.create_user(displayName, email, profilePic || DEFAULT_PIC, playlist_uri);
    res.status(200).send(user);
  },

  checkUser: async (req, res) => {
    const { email } = req.params;
    const db = req.app.get('db');

    const [user] = await db.users.check_user(email);
    req.session.user = user;
    res.status(200).send(req.session.user);
  },

  getUser: (req, res) => {
    if (!req.session.user) {
      return res.status(404).send({ message: 'no user in session' });
    }
    return res.status(200).send(req.session.user);
  },

  logout: (req, res) => {
    req.session = null;
    res.sendStatus(200);
  },

  updateProfilePic: async (req, res) => {
    const { user_id } = req.params;
    const { profilePic } = req.body;
    const db = req.app.get('db');

    const [updatedUser] = await db.users.update_profile_pic(user_id, profilePic);
    res.status(200).send(updatedUser);
  },
};
