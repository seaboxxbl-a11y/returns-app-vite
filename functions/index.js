const { onCall } = require("firebase-functions/v2/https");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const admin = require("firebase-admin");
const { google } = require("googleapis");

admin.initializeApp();

const {
  uploadCIMToDrive,
  migrateCompletedDeliveryPdfs,
  sendDocumentToClient,
  dailyDeliveryReport,
  sendDailySummary,
  embedDeliverySignature,
} = require("./lib/index");
exports.uploadCIMToDrive = uploadCIMToDrive;
exports.migrateCompletedDeliveryPdfs = migrateCompletedDeliveryPdfs;
exports.sendDocumentToClient = sendDocumentToClient;
exports.dailyDeliveryReport = dailyDeliveryReport;
exports.sendDailySummary = sendDailySummary;
exports.embedDeliverySignature = embedDeliverySignature;

/* GOOGLE DRIVE PDF UPLOAD */

exports.uploadReturnPDF = onCall(async (request) => {

  const data = request.data;

  const auth = new google.auth.GoogleAuth({
    keyFile: "credentials.json",
    scopes: ["https://www.googleapis.com/auth/drive.file"],
  });

  const drive = google.drive({
    version: "v3",
    auth: await auth.getClient()
  });

  const buffer = Buffer.from(data.file, "base64");

  const response = await drive.files.create({
    requestBody: {
      name: data.filename,
      parents: ["1AaMEd20uDbuHJeTevMEq05nmvoFbPd3h"]
    },
    media: {
      mimeType: "application/pdf",
      body: buffer
    }
  });

  const fileId = response.data.id;

  return {
    url: `https://drive.google.com/file/d/${fileId}/view`
  };

});


/* RETURN ALERT WHEN DRIVER CREATES RETURN */

exports.returnAlert = onDocumentCreated("returns/{returnId}", async (event) => {

  const data = event.data.data();

  const payload = {
    notification: {
      title: "⚠ New Return Created",
      body: `Client: ${data.clientName} - Reason: ${data.reason}`
    }
  };

  return admin.messaging().sendToTopic("managers", payload);

});
exports.sendReturnEmail = onDocumentCreated(
  "returns/{returnId}",
  async (event) => {
    const EMAILS_ENABLED = false;

    if (!EMAILS_ENABLED) {
      console.log("Emails disabled globally");
      return;
    }

    const data = event.data.data();

    if(
      data.status !== "Closed – Approved" &&
      data.status !== "Closed – Rejected"
    ){
      return;
    }

    const nodemailer = require("nodemailer");

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: "seaboxxreturns@gmail.com",
        pass: "APP_PASSWORD"
      }
    });

    let products = "";

    if(data.items){
      data.items.forEach(item=>{
        products += `${item.product} - Qty ${item.quantity}\n`;
      });
    }

    await transporter.sendMail({
      from: "seaboxxreturns@gmail.com",
      to: "accounts1@seaboxx.mu",
      cc: "stephanedriant@seaboxx.mu, contact@seaboxx.mu",
      subject: `Return ${data.status} - ${data.returnId}`,
      text: `
Return ID: ${data.returnId}

Client: ${data.clientName}

Status: ${data.status}

Created By: ${data.createdBy}

Products:
${products}
`
    });

  }
);
exports.sendPaymentEmail = onDocumentCreated(
  "payments/{paymentId}",
  async (event) => {
    const EMAILS_ENABLED = false;

    if (!EMAILS_ENABLED) {
      console.log("Emails disabled globally");
      return;
    }

    const data = event.data.data();

    if(
      data.status !== "Approved" &&
      data.status !== "Rejected"
    ){
      return;
    }

    const nodemailer = require("nodemailer");

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: "seaboxxreturns@gmail.com",
        pass: "APP_PASSWORD"
      }
    });

    await transporter.sendMail({
      from: "seaboxxreturns@gmail.com",
      to: "accounts1@seaboxx.mu, stephanedriant@seaboxx.mu",
      subject: `Payment ${data.status} - ${data.paymentId}`,
      text: `
Payment ID: ${data.paymentId}

Client: ${data.clientName}

Amount: ${data.amount}

Status: ${data.status}

Approved / Rejected By: ${data.updatedBy}
`
    });

  }
);
