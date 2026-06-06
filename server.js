const express = require("express");
const { chromium } = require("playwright");
const { createClient } = require("@supabase/supabase-js");

const app = express();

app.use(express.json({ limit: "10mb" }));

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

app.get("/health", (req, res) => {
  res.json({
    ok: true,
    service: "1USD Club Certificate Renderer",
  });
});

app.post("/render", async (req, res) => {
  let browser;

  try {
    const { svgUrl, certificateNumber } = req.body;

    if (!svgUrl) {
      return res.status(400).json({
        ok: false,
        error: "Missing svgUrl",
      });
    }

    const safeCertificateNumber = certificateNumber || Date.now();
    const filePath = `rendered/cert-${safeCertificateNumber}.png`;

    const svgResponse = await fetch(svgUrl);

    if (!svgResponse.ok) {
      throw new Error(`Failed to fetch SVG: ${svgResponse.status}`);
    }

    const svgText = await svgResponse.text();

    browser = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });

    const page = await browser.newPage({
      viewport: {
        width: 2480,
        height: 3508,
      },
      deviceScaleFactor: 1,
    });

    await page.setContent(svgText, {
      waitUntil: "networkidle",
    });

    const pngBuffer = await page.screenshot({
      type: "png",
      fullPage: false,
      timeout: 120000,
    });

    await browser.close();

    const { error: uploadError } = await supabase.storage
      .from("certificates")
      .upload(filePath, pngBuffer, {
        contentType: "image/png",
        upsert: true,
      });

    if (uploadError) {
      throw new Error(`Supabase upload failed: ${uploadError.message}`);
    }

    const { data: publicUrlData } = supabase.storage
      .from("certificates")
      .getPublicUrl(filePath);

    res.json({
      ok: true,
      pngPath: filePath,
      pngUrl: publicUrlData.publicUrl,
    });
  } catch (error) {
    if (browser) {
      await browser.close();
    }

    console.error("Render error:", error);

    res.status(500).json({
      ok: false,
      error: error.message,
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Renderer running on port ${PORT}`);
});
