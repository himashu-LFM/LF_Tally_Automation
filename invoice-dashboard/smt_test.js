const nodemailer = require("nodemailer");

async function test() {

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: "Himashu@listenfirstmedia.com",
    pass: "aimjepnkicfadbdi"
  }
});

await transporter.verify();

console.log("SMTP connected successfully");
}

test();