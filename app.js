/* =====================================================
   THUMBNAIL DESIGNER.DEV
   Rendering & Export Engine
   Version 1.1
   - PNG / JPG / WebP image export (aspect ratio)
   - A4 PDF export (independent, multi-page, portrait/landscape)
===================================================== */

"use strict";

(() => {

    /* ================================================
       ELEMENT REFERENCES
    ================================================ */

    const codeInput = document.getElementById("designCode");
    const codeFile = document.getElementById("codeFile");

    const runButton = document.getElementById("runDesign");
    const clearButton = document.getElementById("clearCode");
    const exportButton = document.getElementById("exportDesign");

    const exportA4PortraitBtn = document.getElementById("exportA4Portrait");
    const exportA4LandscapeBtn = document.getElementById("exportA4Landscape");

    const aspectRatio = document.getElementById("aspectRatio");
    const exportFormat = document.getElementById("exportFormat");

    const iframe = document.getElementById("designPreview");
    const canvasWrapper = document.getElementById("canvasWrapper");
    const previewWorkspace = document.querySelector(".preview-workspace");

    const codeStatus = document.getElementById("codeStatus");
    const previewStatus = document.getElementById("previewStatus");

    const dimensionLabel = document.getElementById("dimensionLabel");
    const previewRatio = document.getElementById("previewRatio");
    const previewResolution = document.getElementById("previewResolution");


    /* ================================================
       ASPECT RATIO CONFIGURATION

       Longest output dimension = 2160px
       Render scale = 2x
       Used by IMAGE export only. A4 PDF does NOT use this.
    ================================================ */

    const RATIOS = {

        "1:1": {
            width: 2160,
            height: 2160,
            baseWidth: 1080,
            baseHeight: 1080
        },

        "16:9": {
            width: 2160,
            height: 1215,
            baseWidth: 1080,
            baseHeight: 607.5
        },

        "9:16": {
            width: 1215,
            height: 2160,
            baseWidth: 607.5,
            baseHeight: 1080
        },

        "4:3": {
            width: 2160,
            height: 1620,
            baseWidth: 1080,
            baseHeight: 810
        },

        "4:5": {
            width: 1728,
            height: 2160,
            baseWidth: 864,
            baseHeight: 1080
        }

    };


    /* ================================================
       APPLICATION STATE
    ================================================ */

    let lastRenderedCode = "";

    let isRendering = false;
    let isExporting = false;

    let resizeObserver = null;

    const FONT_URL = new URL(
        "./fonts/fonts/Jyotirupa.ttf",
        window.location.href
    ).href;


    /* ================================================
       STATUS MANAGEMENT
    ================================================ */

    function setCodeStatus(message) {
        codeStatus.textContent = message;
    }

    function setPreviewStatus(message) {
        previewStatus.textContent = message;
    }

    function setButtonState(button, disabled, text) {

        button.disabled = disabled;

        if (text !== undefined) {
            button.textContent = text;
        }

        button.style.opacity = disabled ? "0.65" : "1";
        button.style.cursor = disabled ? "not-allowed" : "pointer";

    }


    /* ================================================
       GET CURRENT RATIO
    ================================================ */

    function getRatioConfig() {

        const ratio = aspectRatio.value;

        return RATIOS[ratio] || RATIOS["1:1"];

    }


    /* ================================================
       UPDATE CANVAS DIMENSIONS
    ================================================ */

    function updateDimensions() {

        const ratio = aspectRatio.value;
        const config = getRatioConfig();

        const dimensions =
            `${config.width} × ${config.height} px`;

        dimensionLabel.textContent = dimensions;

        previewRatio.textContent = `Ratio: ${ratio}`;

        previewResolution.textContent = dimensions;

        canvasWrapper.style.aspectRatio =
            `${config.width} / ${config.height}`;

        updatePreviewGeometry();

    }


    /* ================================================
       RESPONSIVE LIVE PREVIEW

       The iframe uses a fixed logical viewport.
       The dashboard only scales its visual display.
    ================================================ */

    function updatePreviewGeometry() {

        const config = getRatioConfig();

        const availableWidth = Math.max(
            100,
            previewWorkspace.clientWidth - 30
        );

        const availableHeight = Math.max(
            180,
            Math.min(window.innerHeight * 0.72, 780)
        );

        const scale = Math.min(
            availableWidth / config.baseWidth,
            availableHeight / config.baseHeight
        );

        const displayWidth = config.baseWidth * scale;
        const displayHeight = config.baseHeight * scale;

        canvasWrapper.style.width = `${displayWidth}px`;
        canvasWrapper.style.height = `${displayHeight}px`;

        iframe.style.position = "absolute";
        iframe.style.top = "0";
        iframe.style.left = "0";

        iframe.style.width = `${config.baseWidth}px`;
        iframe.style.height = `${config.baseHeight}px`;

        iframe.style.transformOrigin = "top left";
        iframe.style.transform = `scale(${scale})`;

    }


    /* ================================================
       LOAD EXTERNAL LIBRARIES

       html2canvas = HTML to Canvas
       jsPDF = Canvas to PDF
    ================================================ */

    function loadLibrary(url, globalName) {

        return new Promise((resolve, reject) => {

            if (globalName === "html2canvas" && window.html2canvas) {
                resolve(window.html2canvas);
                return;
            }

            if (globalName === "jspdf" && window.jspdf?.jsPDF) {
                resolve(window.jspdf.jsPDF);
                return;
            }

            const existing = document.querySelector(
                `script[data-library="${globalName}"]`
            );

            if (existing) {

                existing.addEventListener("load", () => {

                    const loaded =
                        globalName === "html2canvas"
                            ? window.html2canvas
                            : window.jspdf?.jsPDF;

                    loaded ? resolve(loaded) : reject(
                        new Error(`${globalName} failed to initialize.`)
                    );

                }, { once: true });

                existing.addEventListener("error", () => {
                    reject(new Error(`${globalName} failed to load.`));
                }, { once: true });

                return;
            }

            const script = document.createElement("script");

            script.src = url;
            script.async = true;
            script.crossOrigin = "anonymous";
            script.referrerPolicy = "no-referrer";

            script.dataset.library = globalName;

            script.onload = () => {

                const loaded =
                    globalName === "html2canvas"
                        ? window.html2canvas
                        : window.jspdf?.jsPDF;

                if (loaded) {
                    resolve(loaded);
                } else {
                    reject(
                        new Error(`${globalName} failed to initialize.`)
                    );
                }

            };

            script.onerror = () => {
                reject(new Error(`Unable to load ${globalName}. Check internet connection.`));
            };

            document.head.appendChild(script);

        });

    }


    async function loadRequiredLibraries() {

        const [html2canvas, jsPDF] = await Promise.all([

            loadLibrary(
                "https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js",
                "html2canvas"
            ),

            loadLibrary(
                "https://unpkg.com/jspdf@4.2.1/dist/jspdf.umd.min.js",
                "jspdf"
            )

        ]);

        return {
            html2canvas,
            jsPDF
        };

    }


    /* ================================================
       PREPARE IMPORTED HTML

       Automatically make Jyotirupa available.
       No TTF embedding inside design code.
    ================================================ */

    function prepareHTML(source) {

        let html = source.trim();

        if (!html) {
            throw new Error("Please enter or import HTML design code.");
        }

        if (!/<html[\s>]/i.test(html)) {

            html = `
                <!DOCTYPE html>
                <html lang="en">
                <head>
                    <meta charset="UTF-8">
                </head>
                <body>
                    ${html}
                </body>
                </html>
            `;

        }

        const fontStyle = `
            <style id="thumbnail-designer-font">

                @font-face {
                    font-family: "Jyotirupa";
                    src: url("${FONT_URL}") format("truetype");
                    font-display: swap;
                }

                html, body {
                    width: 100% !important;
                    height: 100% !important;
                    min-width: 0 !important;
                    min-height: 0 !important;
                    margin: 0 !important;
                    overflow: hidden !important;
                }

                body {
                    font-weight: 600;
                }

            </style>
        `;

        const baseTag = `
            <base href="${new URL("./", window.location.href).href}">
        `;

        const viewportTag = `
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
        `;

        if (!/<head[\s>]/i.test(html)) {

            html = html.replace(
                /<html([^>]*)>/i,
                `<html$1><head>${viewportTag}</head>`
            );

        }

        if (!/<base[\s>]/i.test(html)) {
            html = html.replace(/<head([^>]*)>/i, `<head$1>${baseTag}`);
        }

        if (!/<meta[^>]+name=["']viewport["']/i.test(html)) {

            html = html.replace(
                /<head([^>]*)>/i,
                `<head$1>${viewportTag}`
            );

        }

        html = html.replace(
            /<\/head>/i,
            `${fontStyle}</head>`
        );

        return html;

    }


    /* ================================================
       WAIT FOR PREVIEW TO LOAD
    ================================================ */

    function waitForIframe() {

        return new Promise((resolve, reject) => {

            const timeout = setTimeout(() => {

                reject(
                    new Error("Preview loading timed out. Check your design code.")
                );

            }, 20000);

            iframe.onload = () => {

                clearTimeout(timeout);

                resolve();

            };

            iframe.onerror = () => {

                clearTimeout(timeout);

                reject(
                    new Error("Unable to load design preview.")
                );

            };

        });

    }


    /* ================================================
       WAIT FOR IMAGES
    ================================================ */

    async function waitForImages(doc) {

        const images = Array.from(doc.images);

        await Promise.all(

            images.map(async (img) => {

                if (!img.complete) {

                    await new Promise((resolve) => {

                        const timeout = setTimeout(resolve, 12000);

                        img.addEventListener("load", () => {
                            clearTimeout(timeout);
                            resolve();
                        }, { once: true });

                        img.addEventListener("error", () => {
                            clearTimeout(timeout);
                            resolve();
                        }, { once: true });

                    });

                }

                if (img.complete && img.naturalWidth > 0 && img.decode) {

                    try {
                        await img.decode();
                    } catch (error) {
                        // Continue if browser cannot decode an image.
                    }

                }

            })

        );

    }


    /* ================================================
       WAIT FOR FONTS AND DOCUMENT RENDERING
    ================================================ */

    async function waitForFonts(doc) {

        if (!doc.fonts) {
            return;
        }

        try {

            await doc.fonts.load('16px "Jyotirupa"');

            await doc.fonts.ready;

        } catch (error) {

            console.warn("Font loading warning:", error);

        }

    }


    async function waitForPaint() {

        await new Promise(resolve => {
            requestAnimationFrame(() => {
                requestAnimationFrame(resolve);
            });
        });

    }


    /* ================================================
       RUN DESIGN
    ================================================ */

    async function renderDesign() {

        if (isRendering) return;

        const source = codeInput.value.trim();

        if (!source) {

            alert("Please enter or import your design code first.");

            return;

        }

        isRendering = true;

        setButtonState(
            runButton,
            true,
            "Rendering..."
        );

        setPreviewStatus("Rendering");
        setCodeStatus("Processing...");

        try {

            const preparedHTML = prepareHTML(source);

            const loaded = waitForIframe();

            iframe.srcdoc = preparedHTML;

            await loaded;

            const doc = iframe.contentDocument;

            if (!doc) {
                throw new Error("Unable to access design preview.");
            }

            await Promise.all([

                waitForFonts(doc),

                waitForImages(doc)

            ]);

            await waitForPaint();

            lastRenderedCode = source;

            setPreviewStatus("Ready");
            setCodeStatus("Design loaded successfully");

        } catch (error) {

            console.error("Rendering error:", error);

            setPreviewStatus("Error");
            setCodeStatus("Rendering failed");

            alert(error.message || "Unable to render design.");

        } finally {

            isRendering = false;

            setButtonState(
                runButton,
                false,
                "Run Design"
            );

            updatePreviewGeometry();

        }

    }


    /* ================================================
       ENSURE DESIGN IS RENDERED BEFORE EXPORT
    ================================================ */

    async function ensureRendered() {

        if (!codeInput.value.trim()) {

            throw new Error("Please enter your design code first.");

        }

        if (
            lastRenderedCode !== codeInput.value.trim() ||
            !iframe.contentDocument
        ) {

            await renderDesign();

        }

        if (
            !iframe.contentDocument ||
            lastRenderedCode !== codeInput.value.trim()
        ) {

            throw new Error("Design preview is not ready. Please run the design again.");

        }

    }


    /* ================================================
       CAPTURE HIGH-RESOLUTION CANVAS

       Used by IMAGE export (PNG/JPG/WebP) only.
       Aspect-ratio-driven. Independent of A4 PDF.
    ================================================ */

    async function generateCanvas() {

        await ensureRendered();

        const config = getRatioConfig();

        const doc = iframe.contentDocument;

        await waitForFonts(doc);

        await waitForImages(doc);

        await waitForPaint();

        const { html2canvas } = await loadRequiredLibraries();

        const originalCanvas = await html2canvas(
            doc.documentElement,
            {

                width: config.baseWidth,
                height: config.baseHeight,

                windowWidth: config.baseWidth,
                windowHeight: config.baseHeight,

                x: 0,
                y: 0,

                scrollX: 0,
                scrollY: 0,

                scale: 2,

                backgroundColor: null,

                useCORS: true,

                allowTaint: false,

                logging: false,

                foreignObjectRendering: false,

                imageTimeout: 15000

            }
        );


        // Enforce exact output dimensions.

        const finalCanvas = document.createElement("canvas");

        finalCanvas.width = config.width;
        finalCanvas.height = config.height;

        const context = finalCanvas.getContext("2d", {
            alpha: true
        });

        if (!context) {
            throw new Error("Unable to create export canvas.");
        }

        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";

        context.drawImage(
            originalCanvas,
            0,
            0,
            config.width,
            config.height
        );

        originalCanvas.width = 1;
        originalCanvas.height = 1;

        return finalCanvas;

    }


    /* ================================================
       FILE NAME GENERATOR (image)
    ================================================ */

    function getFileName(extension) {

        let title = "thumbnail";

        try {

            title =
                iframe.contentDocument?.title?.trim() ||
                "thumbnail";

        } catch (error) {

            title = "thumbnail";

        }

        title = title
            .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
            .replace(/\s+/g, "-")
            .slice(0, 70);

        const ratio = aspectRatio.value.replace(":", "x");

        return `${title}_${ratio}.${extension}`;

    }


    /* ================================================
       DOWNLOAD BLOB
    ================================================ */

    function downloadBlob(blob, filename) {

        const url = URL.createObjectURL(blob);

        const anchor = document.createElement("a");

        anchor.href = url;
        anchor.download = filename;

        document.body.appendChild(anchor);

        anchor.click();

        anchor.remove();

        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 30000);

    }


    /* ================================================
       CANVAS TO BLOB
    ================================================ */

    function canvasToBlob(canvas, mimeType, quality) {

        return new Promise((resolve, reject) => {

            canvas.toBlob(
                blob => {

                    if (!blob) {

                        reject(
                            new Error("Unable to create image file.")
                        );

                        return;

                    }

                    resolve(blob);

                },
                mimeType,
                quality
            );

        });

    }


    /* ================================================
       EXPORT IMAGE (PNG / JPG / WebP)

       Uses the selected aspect ratio. Independent of A4 PDF.
    ================================================ */

    async function exportImage(canvas, format) {

        let mimeType;

        let extension;

        let quality;

        switch (format) {

            case "jpg":

                mimeType = "image/jpeg";
                extension = "jpg";
                quality = 0.96;

                break;

            case "webp":

                mimeType = "image/webp";
                extension = "webp";
                quality = 0.96;

                break;

            default:

                mimeType = "image/png";
                extension = "png";
                quality = undefined;

        }


        // JPEG requires a solid background.

        if (format === "jpg") {

            const whiteCanvas = document.createElement("canvas");

            whiteCanvas.width = canvas.width;
            whiteCanvas.height = canvas.height;

            const context = whiteCanvas.getContext("2d");

            context.fillStyle = "#ffffff";

            context.fillRect(
                0,
                0,
                whiteCanvas.width,
                whiteCanvas.height
            );

            context.drawImage(canvas, 0, 0);

            canvas = whiteCanvas;

        }

        const blob = await canvasToBlob(
            canvas,
            mimeType,
            quality
        );

        const actualExtension =
            format === "webp" && blob.type !== "image/webp"
                ? "png"
                : extension;

        downloadBlob(
            blob,
            getFileName(actualExtension)
        );

    }


    /* ================================================
       A4 PDF EXPORT (independent system)

       Renders the user's design as an HTML flow at A4
       content width, then paginates at A4 content height.

       - Uses fixed A4 content width and height (mm).
       - Never reads aspectRatio. Fully independent of PNG.
       - Injects its own @font-face using the same FONT_URL.
       - Multi-block via ---ASM--- separator (each block
         starts a new page, natural flow within).
       - Slices tall canvas into A4 pages via jsPDF.
    ================================================ */

    function bodyOfBlock(block) {

        const html = String(block).trim();

        /* 1. Pull out every <style> block (head or body) */
        const styles = [];
        html.replace(
            /<style[^>]*>[\s\S]*?<\/style>/gi,
            function (s) {
                styles.push(s);
                return "";
            }
        );

        /* 2. Get body content (or fall back to whole doc minus wrappers) */
        let body = html;

        const bm = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);

        if (bm) {
            body = bm[1];
        } else {
            body = html
                .replace(/<!DOCTYPE[^>]*>/gi, "")
                .replace(/<head[\s\S]*?<\/head>/gi, "")
                .replace(/<\/?html[^>]*>/gi, "")
                .replace(/<body[^>]*>|<\/body>/gi, "");
        }

        /* 3. Strip leftover style tags from body (we already have them) */
        body = body.replace(
            /<style[^>]*>[\s\S]*?<\/style>/gi,
            ""
        );

        /* 4. Return styles + body together so PDF keeps all CSS */
        return styles.join("\n") + "\n" + body;

    }


    function buildA4FileName(docTitle, orientation) {

        let title = (docTitle || "").trim() || "design";

        title = title
            .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
            .replace(/\s+/g, "-")
            .slice(0, 70);

        return `${title}_A4_${orientation}.pdf`;

    }


    async function exportA4PDF(orientation) {

        if (isExporting || isRendering) return;

        const source = codeInput.value.trim();

        if (!source) {
            alert("Please enter or import your design code first.");
            return;
        }

        isExporting = true;

        const triggerButton =
            orientation === "landscape"
                ? exportA4LandscapeBtn
                : exportA4PortraitBtn;

        const originalLabel =
            orientation === "landscape"
                ? "A4 Landscape PDF"
                : "A4 Portrait PDF";

        if (triggerButton) {
            setButtonState(triggerButton, true, "Exporting PDF...");
        }

        setPreviewStatus("Exporting A4 PDF");

        // ---- A4 constants (mm → CSS px at 96 DPI) ----
        const isLandscape = orientation === "landscape";
        const pageWidthMm = isLandscape ? 297 : 210;
        const pageHeightMm = isLandscape ? 210 : 297;
        const marginMm = 15;
        const contentWidthMm = pageWidthMm - marginMm * 2;
        const contentHeightMm = pageHeightMm - marginMm * 2;

        const MM_TO_PX = 96 / 25.4;
        const contentWidthPx = contentWidthMm * MM_TO_PX;
        const pageHeightPx = contentHeightMm * MM_TO_PX;

        // ---- Extract content blocks ----
        let blocks;

        if (source.indexOf("---ASM---") !== -1) {

            blocks = source
                .split(/---ASM---/g)
                .map(block => bodyOfBlock(block.trim()))
                .filter(block => block);

        } else if (/<html[\s>]/i.test(source)) {

            blocks = [bodyOfBlock(source)];

        } else {

            blocks = [source];

        }

        const contentHTML = blocks
            .map(block => `<div class="a4-block">${block}</div>`)
            .join("\n");

        // ---- Build offscreen iframe HTML ----
        const docHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
@font-face {
    font-family: "Jyotirupa";
    src: url("${FONT_URL}") format("truetype");
    font-display: swap;
}
* { box-sizing: border-box; }
html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    overflow: visible;
}
body {
    width: ${contentWidthPx}px;
    font-family: "Jyotirupa", "Noto Sans Assamese", sans-serif;
    line-height: 1.5;
    color: #000000;
    font-weight: 600;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
}
.a4-block {
    page-break-after: always;
    break-after: page;
}
.a4-block:last-of-type {
    page-break-after: auto;
    break-after: auto;
}
img, table, tr, pre {
    max-width: 100%;
    page-break-inside: avoid;
    break-inside: avoid;
}
h1, h2, h3, h4 {
    page-break-after: avoid;
    break-after: avoid;
}
p, li {
    orphans: 3;
    widows: 3;
}
</style>
</head>
<body>${contentHTML}</body>
</html>`;

        // ---- Create offscreen iframe ----
        const frame = document.createElement("iframe");
        frame.setAttribute("aria-hidden", "true");
        frame.style.cssText =
            "position:fixed;left:-99999px;top:0;border:0;visibility:hidden;" +
            "width:" + contentWidthPx + "px;height:100px;";
        document.body.appendChild(frame);

        try {

            await new Promise(resolve => {
                frame.onload = resolve;
                frame.srcdoc = docHtml;
            });

            const idoc = frame.contentDocument;

            if (!idoc) {
                throw new Error("Unable to create A4 document.");
            }

            // ---- Wait for fonts ----
            try {
                if (idoc.fonts) {
                    await idoc.fonts.load('16px "Jyotirupa"');
                    await idoc.fonts.ready;
                }
            } catch (error) {
                console.warn("A4 font wait warning:", error);
            }

            // ---- Wait for images / paint ----
            await waitForImages(idoc);
            await waitForPaint();

            // ---- Measure and enlarge iframe ----
            const fullHeight = Math.max(
                idoc.documentElement.scrollHeight,
                idoc.body.scrollHeight,
                pageHeightPx
            );

            frame.style.height = fullHeight + "px";
            await waitForPaint();

            // ---- Capture ----
            const captureScale = 2;
            const { html2canvas, jsPDF } = await loadRequiredLibraries();

            const canvas = await html2canvas(idoc.documentElement, {
                width: contentWidthPx,
                height: fullHeight,
                windowWidth: contentWidthPx,
                windowHeight: fullHeight,
                scale: captureScale,
                backgroundColor: "#ffffff",
                useCORS: true,
                allowTaint: false,
                logging: false,
                foreignObjectRendering: false,
                imageTimeout: 15000
            });

            // ---- Build PDF: content-aware vertical placement ----
            const pageSlicePx = Math.round(pageHeightPx * captureScale);
            const canvasH = canvas.height;
            const canvasW = canvas.width;

            const pdf = new jsPDF({
                orientation: orientation,
                unit: "mm",
                format: "a4",
                compress: true
            });

            /* ---- CASE A: content fits on one page → center vertically ---- */
            if (canvasH <= pageSlicePx) {

                const imgHeightMm =
                    (canvasH / canvasW) * contentWidthMm;

                // Equal top & bottom margins
                const yOffsetMm =
                    marginMm + (contentHeightMm - imgHeightMm) / 2;

                const imgData = canvas.toDataURL("image/jpeg", 0.95);

                pdf.addImage(
                    imgData,
                    "JPEG",
                    marginMm,
                    yOffsetMm,
                    contentWidthMm,
                    imgHeightMm,
                    undefined,
                    "FAST"
                );

            /* ---- CASE B: content spans multiple pages → natural flow ---- */
            } else {

                const totalPages = Math.max(
                    1,
                    Math.ceil(canvasH / pageSlicePx)
                );

                for (let i = 0; i < totalPages; i++) {

                    if (i > 0) pdf.addPage();

                    const sliceY = i * pageSlicePx;
                    const sliceH = Math.min(
                        pageSlicePx,
                        canvasH - sliceY
                    );

                    if (sliceH <= 0) continue;

                    const slice = document.createElement("canvas");
                    slice.width = canvasW;
                    slice.height = sliceH;

                    const sctx = slice.getContext("2d");

                    sctx.fillStyle = "#ffffff";
                    sctx.fillRect(0, 0, slice.width, slice.height);

                    sctx.drawImage(
                        canvas,
                        0, sliceY, canvasW, sliceH,
                        0, 0, canvasW, sliceH
                    );

                    const imgData = slice.toDataURL("image/jpeg", 0.95);

                    const imgHeightMm =
                        (sliceH / canvasW) * contentWidthMm;

                    pdf.addImage(
                        imgData,
                        "JPEG",
                        marginMm,
                        marginMm,
                        contentWidthMm,
                        imgHeightMm,
                        undefined,
                        "FAST"
                    );

                    slice.width = 1;
                    slice.height = 1;

                }

            }

            // ---- Save ----
            const docTitle =
                (idoc.title || "").trim() || "design";

            pdf.save(buildA4FileName(docTitle, orientation));

            canvas.width = 1;
            canvas.height = 1;

            setPreviewStatus("A4 PDF exported");

        } catch (error) {

            console.error("A4 PDF error:", error);

            setPreviewStatus("PDF export failed");

            alert(error.message || "Unable to export A4 PDF.");

        } finally {

            if (frame.parentNode) {
                frame.parentNode.removeChild(frame);
            }

            if (triggerButton) {
                setButtonState(triggerButton, false, originalLabel);
            }

            isExporting = false;

        }

    }


    /* ================================================
       MAIN IMAGE EXPORT FUNCTION
    ================================================ */

    async function exportDesign() {

        if (isExporting || isRendering) return;

        isExporting = true;

        setButtonState(
            exportButton,
            true,
            "Preparing Export..."
        );

        setPreviewStatus("Exporting");

        let canvas = null;

        try {

            const format = exportFormat.value;

            canvas = await generateCanvas();

            await exportImage(canvas, format);

            setPreviewStatus("Export successful");

        } catch (error) {

            console.error("Export error:", error);

            setPreviewStatus("Export failed");

            alert(
                error.message ||
                "Unable to export design. Please check your code and assets."
            );

        } finally {

            if (canvas) {

                canvas.width = 1;
                canvas.height = 1;

            }

            isExporting = false;

            setButtonState(
                exportButton,
                false,
                "Save Image"
            );

        }

    }


    /* ================================================
       IMPORT HTML FILE
    ================================================ */

    codeFile.addEventListener("change", async (event) => {

        const file = event.target.files?.[0];

        if (!file) return;

        const allowedExtensions = [
            "html",
            "htm",
            "txt"
        ];

        const extension = file.name
            .split(".")
            .pop()
            .toLowerCase();

        if (!allowedExtensions.includes(extension)) {

            alert("Please select a valid HTML or TXT file.");

            codeFile.value = "";

            return;

        }

        if (file.size > 2 * 1024 * 1024) {

            alert("Maximum allowed design code size is 2 MB.");

            codeFile.value = "";

            return;

        }

        try {

            const source = await file.text();

            codeInput.value = source;

            lastRenderedCode = "";

            setCodeStatus(`Imported: ${file.name}`);

            setPreviewStatus("Ready to run");

        } catch (error) {

            alert("Unable to read selected file.");

        }

        codeFile.value = "";

    });


    /* ================================================
       CLEAR CODE
    ================================================ */

    clearButton.addEventListener("click", () => {

        const confirmed = confirm(
            "Are you sure you want to clear the current design code?"
        );

        if (!confirmed) return;

        codeInput.value = "";

        lastRenderedCode = "";

        iframe.srcdoc = "";

        setCodeStatus("No design loaded");

        setPreviewStatus("Waiting");

    });


    /* ================================================
       RUN DESIGN BUTTON
    ================================================ */

    runButton.addEventListener("click", renderDesign);


    /* ================================================
       IMAGE EXPORT BUTTON
    ================================================ */

    exportButton.addEventListener("click", exportDesign);


    /* ================================================
       A4 PDF EXPORT BUTTONS
    ================================================ */

    if (exportA4PortraitBtn) {

        exportA4PortraitBtn.addEventListener("click", () => {
            exportA4PDF("portrait");
        });

    }

    if (exportA4LandscapeBtn) {

        exportA4LandscapeBtn.addEventListener("click", () => {
            exportA4PDF("landscape");
        });

    }


    /* ================================================
       ASPECT RATIO CHANGE
    ================================================ */

    aspectRatio.addEventListener("change", async () => {

        updateDimensions();

        if (codeInput.value.trim()) {

            await renderDesign();

        }

    });


    /* ================================================
       CODE EDITOR CHANGE DETECTION
    ================================================ */

    codeInput.addEventListener("input", () => {

        if (
            lastRenderedCode &&
            codeInput.value.trim() !== lastRenderedCode
        ) {

            setCodeStatus("Unsaved code changes");

        } else if (!codeInput.value.trim()) {

            setCodeStatus("No design loaded");

        }

    });


    /* ================================================
       RESPONSIVE RESIZING
    ================================================ */

    if ("ResizeObserver" in window) {

        resizeObserver = new ResizeObserver(() => {
            updatePreviewGeometry();
        });

        resizeObserver.observe(previewWorkspace);

    } else {

        window.addEventListener(
            "resize",
            updatePreviewGeometry
        );

    }


    /* ================================================
       INITIALIZE APPLICATION
    ================================================ */

    function initialize() {

        updateDimensions();

        setPreviewStatus("Waiting");

        setCodeStatus("No design loaded");

        updatePreviewGeometry();

    }

    initialize();


})();
