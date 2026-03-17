const express = require("express");
const puppeteer = require("puppeteer");
const path = require("path");
const crypto = require("crypto");
const fs = require("fs");

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Generate a key pair once (for demo purposes)
// In production, you'd store keys securely (e.g., in a vault)
const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.post("/snapshot", async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).send("URL required");

  try {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: "networkidle2" });

    // Generate PDF and screenshot
    const pdfBuffer = await page.pdf({ format: "A4" });
    const screenshotBuffer = await page.screenshot({ fullPage: true });

    await browser.close();

    // --- Hashing ---
    const pdfHash = crypto.createHash("sha256").update(pdfBuffer).digest("hex");
    const screenshotHash = crypto
      .createHash("sha256")
      .update(screenshotBuffer)
      .digest("hex");

    // --- Digital Signatures ---
    const pdfSignature = crypto
      .sign("sha256", pdfBuffer, privateKey)
      .toString("base64");
    const screenshotSignature = crypto
      .sign("sha256", screenshotBuffer, privateKey)
      .toString("base64");

    // Return everything
    res.json({
      pdf: pdfBuffer.toString("base64"),
      screenshot: screenshotBuffer.toString("base64"),
      metadata: {
        url,
        timestamp: new Date().toISOString(),
        pdfHash,
        screenshotHash,
        pdfSignature,
        screenshotSignature,
        publicKey: publicKey.export({ type: "pkcs1", format: "pem" }), // shareable for verification
      },
    });
    //  console.log("res>>>>>", res);
  } catch (err) {
    res.status(500).send("Error: " + err.message);
  }
});

app.listen(3000, () => console.log("Server running on http://localhost:3000"));
