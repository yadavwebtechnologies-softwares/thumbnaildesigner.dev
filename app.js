/* =====================================================
   THUMBNAIL DESIGNER.DEV
   Auto Jyotirupa Font + Image/A4 PDF Export
===================================================== */

"use strict";

(() => {

    /* ---------- ELEMENTS ---------- */
    const codeInput       = document.getElementById("designCode");
    const codeFile        = document.getElementById("codeFile");
    const runButton       = document.getElementById("runDesign");
    const clearButton     = document.getElementById("clearCode");
    const exportButton    = document.getElementById("exportDesign");
    const exportA4PortraitBtn  = document.getElementById("exportA4Portrait");
    const exportA4LandscapeBtn = document.getElementById("exportA4Landscape");
    const aspectRatio     = document.getElementById("aspectRatio");
    const exportFormat    = document.getElementById("exportFormat");
    const iframe          = document.getElementById("designPreview");
    const canvasWrapper   = document.getElementById("canvasWrapper");
    const previewWorkspace = document.querySelector(".preview-workspace");
    const codeStatus      = document.getElementById("codeStatus");
    const previewStatus   = document.getElementById("previewStatus");
    const dimensionLabel  = document.getElementById("dimensionLabel");
    const previewRatio    = document.getElementById("previewRatio");
    const previewResolution = document.getElementById("previewResolution");

    /* ---------- RATIOS ---------- */
    const RATIOS = {
        "1:1":  { width:2160, height:2160, baseWidth:1080, baseHeight:1080 },
        "16:9": { width:2160, height:1215, baseWidth:1080, baseHeight:607.5 },
        "9:16": { width:1215, height:2160, baseWidth:607.5, baseHeight:1080 },
        "4:3":  { width:2160, height:1620, baseWidth:1080, baseHeight:810 },
        "4:5":  { width:1728, height:2160, baseWidth:864,  baseHeight:1080 }
    };

    /* ---------- STATE ---------- */
    let lastRenderedCode = "";
    let isRendering = false;
    let isExporting = false;
    let resizeObserver = null;

    const FONT_URL = new URL("./fonts/fonts/Jyotirupa.ttf", window.location.href).href;

    /* Base64 font data — loaded once, used for html2canvas + PDF export
       so external font URLs are never fetched inside export iframes. */
    let FONT_DATA_URI = null;

    async function preloadFontData() {
        try {
            const res = await fetch(FONT_URL);
            if (!res.ok) throw new Error(`Font fetch failed: HTTP ${res.status}`);
            const blob = await res.blob();
            if (blob.size < 1024) throw new Error(`Font file too small (${blob.size} bytes) — likely corrupt.`);
            FONT_DATA_URI = await new Promise((resolve, reject) => {
                const r = new FileReader();
                r.onload = () => resolve(r.result);
                r.onerror = () => reject(new Error("FileReader failed"));
                r.readAsDataURL(blob);
            });
            console.log(`[font] Jyotirupa preloaded: ${blob.size} bytes`);
        } catch (err) {
            console.error("[font] Preload failed:", err);
            alert(
                "Jyotirupa font could not be loaded.\n\n" +
                "Expected at: " + FONT_URL + "\n\n" +
                "Reason: " + err.message + "\n\n" +
                "Exports will use fallback fonts until this is fixed."
            );
            FONT_DATA_URI = null;
        }
    }

    /* ---------- ASSAMESE DETECTION ---------- */
    // Assamese uses the Bengali script block U+0980–U+09FF
    const ASSAMESE_RE = /[\u0980-\u09FF]/;

    function hasAssamese(html) {
        return ASSAMESE_RE.test(html || "");
    }

    /* ---------- STATUS ---------- */
    function setCodeStatus(m){ codeStatus.textContent = m; }
    function setPreviewStatus(m){ previewStatus.textContent = m; }
    function setButtonState(btn, disabled, text){
        btn.disabled = disabled;
        if (text !== undefined) btn.textContent = text;
        btn.style.opacity = disabled ? "0.65" : "1";
        btn.style.cursor  = disabled ? "not-allowed" : "pointer";
    }

    function getRatioConfig(){
        return RATIOS[aspectRatio.value] || RATIOS["1:1"];
    }

    function updateDimensions(){
        const config = getRatioConfig();
        const dim = `${config.width} × ${config.height} px`;
        dimensionLabel.textContent = dim;
        previewRatio.textContent = `Ratio: ${aspectRatio.value}`;
        previewResolution.textContent = dim;
        canvasWrapper.style.aspectRatio = `${config.width} / ${config.height}`;
        updatePreviewGeometry();
    }

    function updatePreviewGeometry(){
        const config = getRatioConfig();
        const availW = Math.max(100, previewWorkspace.clientWidth - 30);
        const availH = Math.max(180, Math.min(window.innerHeight * 0.72, 780));
        const scale = Math.min(availW / config.baseWidth, availH / config.baseHeight);
        canvasWrapper.style.width  = `${config.baseWidth  * scale}px`;
        canvasWrapper.style.height = `${config.baseHeight * scale}px`;
        iframe.style.position = "absolute";
        iframe.style.top = "0";
        iframe.style.left = "0";
        iframe.style.width  = `${config.baseWidth}px`;
        iframe.style.height = `${config.baseHeight}px`;
        iframe.style.transformOrigin = "top left";
        iframe.style.transform = `scale(${scale})`;
    }

    /* ---------- LIB LOADER ---------- */
    function loadLibrary(url, globalName){
        return new Promise((resolve, reject) => {
            if (globalName === "html2canvas" && window.html2canvas) return resolve(window.html2canvas);
            if (globalName === "jspdf" && window.jspdf?.jsPDF)    return resolve(window.jspdf.jsPDF);

            const existing = document.querySelector(`script[data-library="${globalName}"]`);
            if (existing) {
                existing.addEventListener("load", () => {
                    const l = globalName === "html2canvas" ? window.html2canvas : window.jspdf?.jsPDF;
                    l ? resolve(l) : reject(new Error(`${globalName} failed to initialize.`));
                }, { once:true });
                existing.addEventListener("error", () => reject(new Error(`${globalName} failed to load.`)), { once:true });
                return;
            }

            const s = document.createElement("script");
            s.src = url;
            s.async = true;
            s.crossOrigin = "anonymous";
            s.dataset.library = globalName;
            s.onload = () => {
                const l = globalName === "html2canvas" ? window.html2canvas : window.jspdf?.jsPDF;
                l ? resolve(l) : reject(new Error(`${globalName} failed to initialize.`));
            };
            s.onerror = () => reject(new Error(`Unable to load ${globalName}.`));
            document.head.appendChild(s);
        });
    }

    async function loadRequiredLibraries(){
        const [html2canvas, jsPDF] = await Promise.all([
            loadLibrary("https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js","html2canvas"),
            loadLibrary("https://unpkg.com/jspdf@4.2.1/dist/jspdf.umd.min.js","jspdf")
        ]);
        return { html2canvas, jsPDF };
    }

    /* ---------- PREPARE HTML ----------
       Auto-detect Assamese. If present, inject @font-face + apply Jyotirupa.
       If English only, define @font-face but do NOT force it.
    ---------- */
    function prepareHTML(source){
        let html = source.trim();
        if (!html) throw new Error("Please enter or import HTML design code.");

        if (!/<html[\s>]/i.test(html)) {
            html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"></head><body>${html}</body></html>`;
        }

        const assamese = hasAssamese(source);

        const fontSrc = FONT_DATA_URI || FONT_URL;

        const fontStyle = `
            <style id="thumbnail-designer-font">
                @font-face {
                    font-family: "Jyotirupa";
                    src: url("${fontSrc}") format("truetype");
                    font-display: block;
                }
                ${assamese ? `
                body, body * {
                    font-family: "Jyotirupa", "Noto Sans Assamese", sans-serif !important;
                }
                ` : ""}
                html, body {
                    width: 100% !important;
                    height: 100% !important;
                    min-width: 0 !important;
                    min-height: 0 !important;
                    margin: 0 !important;
                    overflow: hidden !important;
                }
            </style>
        `;

        const baseTag = `<base href="${new URL("./", window.location.href).href}">`;
        const viewportTag = `<meta name="viewport" content="width=device-width, initial-scale=1.0">`;

        if (!/<head[\s>]/i.test(html)) {
            html = html.replace(/<html([^>]*)>/i, `<html$1><head>${viewportTag}</head>`);
        }
        if (!/<base[\s>]/i.test(html)) {
            html = html.replace(/<head([^>]*)>/i, `<head$1>${baseTag}`);
        }
        if (!/<meta[^>]+name=["']viewport["']/i.test(html)) {
            html = html.replace(/<head([^>]*)>/i, `<head$1>${viewportTag}`);
        }
        html = html.replace(/<\/head>/i, `${fontStyle}</head>`);

        return html;
    }

    /* ---------- WAITERS ---------- */
    function waitForIframe(){
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error("Preview loading timed out.")), 20000);
            iframe.onload = () => { clearTimeout(timeout); resolve(); };
            iframe.onerror = () => { clearTimeout(timeout); reject(new Error("Unable to load preview.")); };
        });
    }

    async function waitForImages(doc){
        const images = Array.from(doc.images);
        await Promise.all(images.map(async img => {
            if (!img.complete) {
                await new Promise(res => {
                    const t = setTimeout(res, 12000);
                    img.addEventListener("load",  () => { clearTimeout(t); res(); }, { once:true });
                    img.addEventListener("error", () => { clearTimeout(t); res(); }, { once:true });
                });
            }
            if (img.complete && img.naturalWidth > 0 && img.decode) {
                try { await img.decode(); } catch(_) {}
            }
        }));
    }

    async function waitForFonts(doc){
        if (!doc.fonts) return;
        try {
            await doc.fonts.load('16px "Jyotirupa"');
            await doc.fonts.ready;
        } catch (e) {
            console.warn("Font wait warning:", e);
        }
    }

    async function waitForPaint(){
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    }

    /* ---------- RENDER ---------- */
    async function renderDesign(){
        if (isRendering) return;
        const source = codeInput.value.trim();
        if (!source) { alert("Please enter or import your design code first."); return; }

        isRendering = true;
        setButtonState(runButton, true, "Rendering...");
        setPreviewStatus("Rendering");
        setCodeStatus("Processing...");

        try {
            const preparedHTML = prepareHTML(source);
            const loaded = waitForIframe();
            iframe.srcdoc = preparedHTML;
            await loaded;

            const doc = iframe.contentDocument;
            if (!doc) throw new Error("Unable to access preview.");

            await Promise.all([waitForFonts(doc), waitForImages(doc)]);
            await waitForPaint();

            lastRenderedCode = source;
            setPreviewStatus("Ready");
            setCodeStatus(hasAssamese(source) ? "Design loaded (Jyotirupa applied)" : "Design loaded successfully");
        } catch (err) {
            console.error("Render error:", err);
            setPreviewStatus("Error");
            setCodeStatus("Rendering failed");
            alert(err.message || "Unable to render design.");
        } finally {
            isRendering = false;
            setButtonState(runButton, false, "Run Design");
            updatePreviewGeometry();
        }
    }

    async function ensureRendered(){
        if (!codeInput.value.trim()) throw new Error("Please enter your design code first.");
        if (lastRenderedCode !== codeInput.value.trim() || !iframe.contentDocument) {
            await renderDesign();
        }
        if (!iframe.contentDocument || lastRenderedCode !== codeInput.value.trim()) {
            throw new Error("Preview is not ready. Please run the design again.");
        }
    }

    /* ---------- CANVAS CAPTURE (image export) ---------- */
    async function generateCanvas(){
        await ensureRendered();
        const config = getRatioConfig();
        const doc = iframe.contentDocument;

        await waitForFonts(doc);
        await waitForImages(doc);
        await waitForPaint();

        const { html2canvas } = await loadRequiredLibraries();

        // Verify font is really loaded before capture
        if (doc.fonts && hasAssamese(source)) {
            try {
                await doc.fonts.load('16px "Jyotirupa"');
                await doc.fonts.ready;
                if (!doc.fonts.check('16px "Jyotirupa"')) {
                    throw new Error("Jyotirupa not loaded in preview iframe.");
                }
            } catch (e) {
                console.error("[IMG] Font check failed:", e);
                throw new Error(
                    "Jyotirupa failed to load. Check /fonts/fonts/Jyotirupa.ttf."
                );
            }
        }

        const originalCanvas = await html2canvas(doc.documentElement, {
            width: config.baseWidth,
            height: config.baseHeight,
            windowWidth: config.baseWidth,
            windowHeight: config.baseHeight,
            x: 0, y: 0,
            scrollX: 0, scrollY: 0,
            scale: 2,
            backgroundColor: null,
            useCORS: true,
            allowTaint: false,
            logging: false,
            foreignObjectRendering: false,
            imageTimeout: 15000,
            letterRendering: true,
            removeContainer: true
        });
        const finalCanvas = document.createElement("canvas");
        finalCanvas.width  = config.width;
        finalCanvas.height = config.height;
        const ctx = finalCanvas.getContext("2d", { alpha: true });
        if (!ctx) throw new Error("Unable to create export canvas.");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(originalCanvas, 0, 0, config.width, config.height);
        originalCanvas.width = 1; originalCanvas.height = 1;
        return finalCanvas;
    }

    /* ---------- FILE HELPERS ---------- */
    function getFileName(ext){
        let title = "thumbnail";
        try { title = iframe.contentDocument?.title?.trim() || "thumbnail"; } catch(_) {}
        title = title.replace(/[<>:"/\\|?*\x00-\x1F]/g, "").replace(/\s+/g,"-").slice(0,70);
        return `${title}_${aspectRatio.value.replace(":","x")}.${ext}`;
    }

    function downloadBlob(blob, filename){
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
    }

    function canvasToBlob(canvas, mime, quality){
        return new Promise((resolve, reject) => {
            canvas.toBlob(b => b ? resolve(b) : reject(new Error("Unable to create image file.")), mime, quality);
        });
    }

    /* ---------- IMAGE EXPORT ---------- */
    async function exportImage(canvas, format){
        let mime, ext, quality;
        switch(format){
            case "jpg":  mime="image/jpeg"; ext="jpg"; quality=0.96; break;
            case "webp": mime="image/webp"; ext="webp"; quality=0.96; break;
            default:     mime="image/png";  ext="png"; quality=undefined;
        }
        if (format === "jpg") {
            const wc = document.createElement("canvas");
            wc.width = canvas.width; wc.height = canvas.height;
            const c = wc.getContext("2d");
            c.fillStyle = "#ffffff";
            c.fillRect(0,0,wc.width,wc.height);
            c.drawImage(canvas, 0, 0);
            canvas = wc;
        }
        const blob = await canvasToBlob(canvas, mime, quality);
        const realExt = (format === "webp" && blob.type !== "image/webp") ? "png" : ext;
        downloadBlob(blob, getFileName(realExt));
    }

    async function exportDesign(){
        if (isExporting || isRendering) return;
        isExporting = true;
        setButtonState(exportButton, true, "Preparing Export...");
        setPreviewStatus("Exporting");
        let canvas = null;
        try {
            canvas = await generateCanvas();
            await exportImage(canvas, exportFormat.value);
            setPreviewStatus("Export successful");
        } catch (err) {
            console.error("Export error:", err);
            setPreviewStatus("Export failed");
            alert(err.message || "Unable to export design.");
        } finally {
            if (canvas) { canvas.width = 1; canvas.height = 1; }
            isExporting = false;
            setButtonState(exportButton, false, "Save Image");
        }
    }

    /* ---------- A4 PDF EXPORT ----------
       Renders design at A4 content width via offscreen iframe,
       captures with html2canvas, slices into A4 pages, saves via jsPDF.
       Font is embedded via @font-face inside the offscreen iframe,
       and rendering waits for fonts.ready — so Jyotirupa is available
       even though jsPDF itself cannot shape Assamese text.
    ---------- */
    function bodyOfBlock(block){
        const html = String(block).trim();
        const bm = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
        if (bm) return bm[1];
        return html
            .replace(/<!DOCTYPE[^>]*>/gi,"")
            .replace(/<head[\s\S]*?<\/head>/gi,"")
            .replace(/<\/?html[^>]*>/gi,"")
            .replace(/<body[^>]*>|<\/body>/gi,"");
    }

    async function exportA4PDF(orientation){
        if (isExporting || isRendering) return;

        const source = codeInput.value.trim();
        if (!source) { alert("Please enter or import your design code first."); return; }

        isExporting = true;
        const trigger = orientation === "landscape" ? exportA4LandscapeBtn : exportA4PortraitBtn;
        const label   = orientation === "landscape" ? "A4 Landscape PDF" : "A4 Portrait PDF";
        if (trigger) setButtonState(trigger, true, "Exporting PDF...");
        setPreviewStatus("Exporting A4 PDF");

        const isLandscape = orientation === "landscape";
        const pageWidthMm  = isLandscape ? 297 : 210;
        const pageHeightMm = isLandscape ? 210 : 297;
        const marginMm     = 15;
        const contentWidthMm  = pageWidthMm  - marginMm * 2;
        const contentHeightMm = pageHeightMm - marginMm * 2;

        const MM_TO_PX = 96 / 25.4;
        const contentWidthPx  = contentWidthMm  * MM_TO_PX;
        const pageHeightPx    = contentHeightMm * MM_TO_PX;

        const assamese = hasAssamese(source);

        // Split into pages if user provided ---PAGE--- markers
        const blocks = source.includes("---PAGE---")
            ? source.split(/---\s*PAGE\s*---/g).map(b => bodyOfBlock(b)).filter(Boolean)
            : [bodyOfBlock(source)];

        const bodyHTML = blocks.map((b, i) =>
            `<div class="a4-block">${b}</div>`
        ).join("\n");

        const docHtml = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8">
<style>
@font-face {
    font-family: "Jyotirupa";
    src: url("${FONT_DATA_URI || FONT_URL}") format("truetype");
    font-display: block;
}
* { box-sizing: border-box; }
html, body { margin:0; padding:0; background:#ffffff; overflow:visible; }
body {
    width: ${contentWidthPx}px;
    ${assamese
        ? `font-family: "Jyotirupa", "Noto Sans Assamese", sans-serif;`
        : `font-family: Arial, Helvetica, sans-serif;`}
    line-height: 1.5;
    color: #000000;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
}
.a4-block { page-break-after: always; break-after: page; }
.a4-block:last-of-type { page-break-after: auto; break-after: auto; }
img, table, tr, pre { max-width:100%; page-break-inside:avoid; break-inside:avoid; }
h1, h2, h3, h4 { page-break-after:avoid; break-after:avoid; }
p, li { orphans:3; widows:3; }
</style></head>
<body>${bodyHTML}</body></html>`;

        const frame = document.createElement("iframe");
        frame.setAttribute("aria-hidden","true");
        frame.style.cssText =
            "position:fixed;left:-99999px;top:0;border:0;visibility:hidden;" +
            `width:${contentWidthPx}px;height:100px;`;
        document.body.appendChild(frame);

        try {
            await new Promise(resolve => { frame.onload = resolve; frame.srcdoc = docHtml; });
            const idoc = frame.contentDocument;
            if (!idoc) throw new Error("Unable to create A4 document.");

            // Wait for font — MUST succeed, else fail loudly
            if (idoc.fonts) {
                try {
                    await idoc.fonts.load('16px "Jyotirupa"');
                    await idoc.fonts.ready;
                    if (!idoc.fonts.check('16px "Jyotirupa"')) {
                        throw new Error("Jyotirupa not available in PDF render context.");
                    }
                } catch (e) {
                    console.error("[PDF] Font check failed:", e);
                    throw new Error(
                        "Jyotirupa failed to load in the PDF renderer. " +
                        "Verify /fonts/fonts/Jyotirupa.ttf exists and is a valid TTF."
                    );
                }
            }
            await waitForImages(idoc);
            await waitForPaint();

            // Enlarge iframe to full content height
            const fullHeight = Math.max(
                idoc.documentElement.scrollHeight,
                idoc.body.scrollHeight,
                pageHeightPx
            );
            frame.style.height = fullHeight + "px";
            await waitForPaint();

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
                imageTimeout: 15000,
                letterRendering: true,
                removeContainer: true
            });

            const canvasW = canvas.width;
            const canvasH = canvas.height;
            const pageSlicePx = Math.round(pageHeightPx * captureScale);

            const pdf = new jsPDF({
                orientation,
                unit: "mm",
                format: "a4",
                compress: true
            });

            // Case A: single page → center vertically
            if (canvasH <= pageSlicePx) {
                const imgHeightMm = (canvasH / canvasW) * contentWidthMm;
                const yOffsetMm = marginMm + (contentHeightMm - imgHeightMm) / 2;
                const data = canvas.toDataURL("image/jpeg", 0.95);
                pdf.addImage(data, "JPEG", marginMm, yOffsetMm, contentWidthMm, imgHeightMm, undefined, "FAST");
            }
            // Case B: multi-page → natural slice flow
            else {
                const totalPages = Math.max(1, Math.ceil(canvasH / pageSlicePx));
                for (let i = 0; i < totalPages; i++) {
                    if (i > 0) pdf.addPage();
                    const sy = i * pageSlicePx;
                    const sh = Math.min(pageSlicePx, canvasH - sy);
                    if (sh <= 0) continue;

                    const slice = document.createElement("canvas");
                    slice.width  = canvasW;
                    slice.height = sh;
                    const sctx = slice.getContext("2d");
                    sctx.fillStyle = "#ffffff";
                    sctx.fillRect(0, 0, slice.width, slice.height);
                    sctx.drawImage(canvas, 0, sy, canvasW, sh, 0, 0, canvasW, sh);

                    const data = slice.toDataURL("image/jpeg", 0.95);
                    const imgHeightMm = (sh / canvasW) * contentWidthMm;
                    pdf.addImage(data, "JPEG", marginMm, marginMm, contentWidthMm, imgHeightMm, undefined, "FAST");

                    slice.width = 1; slice.height = 1;
                }
            }

            const docTitle = (idoc.title || "").trim() || "design";
            const safeTitle = docTitle.replace(/[<>:"/\\|?*\x00-\x1F]/g,"").replace(/\s+/g,"-").slice(0,70) || "design";
            pdf.save(`${safeTitle}_A4_${orientation}.pdf`);

            canvas.width = 1; canvas.height = 1;
            setPreviewStatus("A4 PDF exported");

        } catch (err) {
            console.error("A4 PDF error:", err);
            setPreviewStatus("PDF export failed");
            alert(err.message || "Unable to export A4 PDF.");
        } finally {
            if (frame.parentNode) frame.parentNode.removeChild(frame);
            if (trigger) setButtonState(trigger, false, label);
            isExporting = false;
        }
    }

    /* ---------- EVENT WIRING ---------- */
    codeFile.addEventListener("change", async event => {
        const file = event.target.files?.[0];
        if (!file) return;
        const ext = file.name.split(".").pop().toLowerCase();
        if (!["html","htm","txt"].includes(ext)) {
            alert("Please select a valid HTML or TXT file.");
            codeFile.value = ""; return;
        }
        if (file.size > 2 * 1024 * 1024) {
            alert("Maximum allowed design code size is 2 MB.");
            codeFile.value = ""; return;
        }
        try {
            const src = await file.text();
            codeInput.value = src;
            lastRenderedCode = "";
            setCodeStatus(`Imported: ${file.name}`);
            setPreviewStatus("Ready to run");
        } catch(_) { alert("Unable to read selected file."); }
        codeFile.value = "";
    });

    clearButton.addEventListener("click", () => {
        if (!confirm("Clear the current design code?")) return;
        codeInput.value = "";
        lastRenderedCode = "";
        iframe.srcdoc = "";
        setCodeStatus("No design loaded");
        setPreviewStatus("Waiting");
    });

    runButton.addEventListener("click", renderDesign);
    exportButton.addEventListener("click", exportDesign);

    if (exportA4PortraitBtn)  exportA4PortraitBtn.addEventListener("click",  () => exportA4PDF("portrait"));
    if (exportA4LandscapeBtn) exportA4LandscapeBtn.addEventListener("click", () => exportA4PDF("landscape"));

    aspectRatio.addEventListener("change", async () => {
        updateDimensions();
        if (codeInput.value.trim()) await renderDesign();
    });

    codeInput.addEventListener("input", () => {
        if (lastRenderedCode && codeInput.value.trim() !== lastRenderedCode) {
            setCodeStatus("Unsaved code changes");
        } else if (!codeInput.value.trim()) {
            setCodeStatus("No design loaded");
        }
    });

    if ("ResizeObserver" in window) {
        resizeObserver = new ResizeObserver(updatePreviewGeometry);
        resizeObserver.observe(previewWorkspace);
    } else {
        window.addEventListener("resize", updatePreviewGeometry);
    }

    async function initialize(){
        setPreviewStatus("Loading font...");
        setCodeStatus("Loading font...");

        await preloadFontData();

        updateDimensions();
        setPreviewStatus(FONT_DATA_URI ? "Ready" : "Font missing");
        setCodeStatus(FONT_DATA_URI ? "No design loaded" : "⚠ Font not loaded — check console");
        updatePreviewGeometry();
    }
    initialize();

})();
