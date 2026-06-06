const express = require("express");
const { chromium } = require("playwright");

const app = express();

app.use(express.json({ limit: "10mb" }));

app.get("/health", (req, res) => {
  res.json({
    ok: true,
    service: "1USD Club Certificate Renderer",
  });
});

app.post("/render", async (req, res) => {
  let browser;

  try {
    const { svgUrl } = req.body;

    if (!svgUrl) {
      return res.status(400).json({
        ok: false,
        error: "Missing svgUrl",
      });
    }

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

    res.setHeader("Content-Type", "image/png");
    res.send(pngBuffer);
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
