const nodemailer = require('nodemailer');

function sendMail(config, message) {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    requireTLS: true,
    auth: {
      user: config.email.username,
      pass: config.email.password,
    },
  });

  return transporter.sendMail({ from: `"${config.email.username}" <${config.email.username}>`, ...message });
}

module.exports = {
  sendEmail: async (req, res) => {
    const { firstName, lastName, subject, email, message } = req.body;
    const config = req.app.get('config');

    await sendMail(config, {
      to: config.email.username,
      subject,
      text: `Name: ${firstName} ${lastName} \n Email: ${email} \n Message: ${message}`,
    }).catch(err => console.log(err));

    res.sendStatus(200);
  },

  sendInvite: async (req, res) => {
    const { email, roomUrl } = req.body;
    const config = req.app.get('config');

    await sendMail(config, {
      to: email,
      subject: 'Come jam with me!',
      text: `Come listen on Desktop DJ with me! ${roomUrl}`,
    }).catch(err => console.log(err));

    res.sendStatus(200);
  },
};
