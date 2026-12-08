<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="theme-color" content="#ffffff">

    <title>Thumbnail Designer.dev</title>

    <link rel="stylesheet" href="style.css">

    <!-- Jyotirupa Font: Loaded from repository root folder -->
    <link rel="preload"
          href="./fonts/fonts/Jyotirupa.ttf"
          as="font"
          type="font/ttf"
          crossorigin>

    <style>
        @font-face {
            font-family: "Jyotirupa";
            src: url("./fonts/fonts/Jyotirupa.ttf") format("truetype");
            font-display: swap;
        }
    </style>

    <script src="app.js" defer></script>
</head>

<body>

    <div class="app-container">

        <!-- HEADER -->
        <header class="app-header">

            <div class="brand">
                <div class="brand-icon">T</div>

                <div class="brand-info">
                    <h1>Thumbnail Designer<span>.dev</span></h1>
                    <p>Design & Export Studio</p>
                </div>
            </div>

            <div class="header-status">
                <span class="status-dot"></span>
                Ready
            </div>

        </header>


        <!-- MAIN DASHBOARD -->
        <main class="dashboard">

            <!-- LEFT: DESIGN EDITOR -->
            <section class="editor-panel">

                <div class="section-heading">
                    <div>
                        <h2>Design Editor</h2>
                        <p>Import or paste your HTML design code.</p>
                    </div>
                </div>


                <!-- IMPORT CODE -->
                <div class="editor-toolbar">

                    <label for="codeFile" class="secondary-button">
                        Import Code
                    </label>

                    <input
                        type="file"
                        id="codeFile"
                        accept=".html,.htm,.txt"
                        hidden
                    >

                    <button id="clearCode" class="secondary-button">
                        Clear
                    </button>

                </div>


                <!-- CODE INPUT -->
                <div class="code-container">

                    <div class="code-header">
                        <span>HTML / CSS Design Code</span>
                        <span id="codeStatus">No design loaded</span>
                    </div>

                    <textarea
                        id="designCode"
                        spellcheck="false"
                        placeholder="Paste your complete HTML / CSS design code here...

Jyotirupa is linked automatically — do NOT paste @font-face.

For multi-page A4 PDF, separate blocks with a line containing:
---ASM---

Example:

<h1>শিৰোনাম</h1>
<p>Your Assamese text goes here...</p>"
                    ></textarea>

                </div>


                <!-- RUN BUTTON -->
                <button id="runDesign" class="primary-button">
                    <span>Run Design</span>
                </button>


                <!-- RATIO SETTINGS -->
                <div class="settings-section">

                    <div class="section-heading">
                        <div>
                            <h3>Canvas Settings</h3>
                            <p>Choose your output dimensions (PNG export only).</p>
                        </div>
                    </div>

                    <label for="aspectRatio">Aspect Ratio</label>

                    <select id="aspectRatio">
                        <option value="1:1" selected>1:1 — Square</option>
                        <option value="16:9">16:9 — Landscape</option>
                        <option value="9:16">9:16 — Portrait</option>
                        <option value="4:3">4:3 — Standard</option>
                        <option value="4:5">4:5 — Portrait Social</option>
                    </select>

                    <div class="dimension-info">
                        <span>Output Dimensions</span>
                        <strong id="dimensionLabel">2160 × 2160 px</strong>
                    </div>

                </div>


                <!-- EXPORT SETTINGS (IMAGE) -->
                <div class="settings-section">

                    <div class="section-heading">
                        <div>
                            <h3>Image Export</h3>
                            <p>Export your design as a high-resolution image (uses selected aspect ratio).</p>
                        </div>
                    </div>

                    <label for="exportFormat">Image Format</label>

                    <select id="exportFormat">
                        <option value="png" selected>PNG Image</option>
                        <option value="jpg">JPG Image</option>
                        <option value="webp">WebP Image</option>
                    </select>

                    <button id="exportDesign" class="export-button">
                        Save Image
                    </button>

                </div>


                <!-- EXPORT SETTINGS (A4 PDF) -->
                <div class="settings-section">

                    <div class="section-heading">
                        <div>
                            <h3>A4 PDF Export</h3>
                            <p>Export as a real A4 document (210 × 297 mm) with automatic multi-page flow. Independent of aspect ratio.</p>
                        </div>
                    </div>

                    <div class="editor-toolbar">
                        <button type="button" class="secondary-button" id="exportA4Portrait">
                            A4 Portrait PDF
                        </button>
                        <button type="button" class="secondary-button" id="exportA4Landscape">
                            A4 Landscape PDF
                        </button>
                    </div>

                </div>

            </section>


            <!-- RIGHT: LIVE PREVIEW -->
            <section class="preview-panel">

                <div class="preview-header">

                    <div>
                        <h2>Live Preview</h2>
                        <p>Your rendered design will appear here.</p>
                    </div>

                    <span id="previewStatus" class="preview-badge">
                        Waiting
                    </span>

                </div>


                <!-- PREVIEW CANVAS -->
                <div class="preview-workspace">

                    <div id="canvasWrapper" class="canvas-wrapper">

                        <iframe
                            id="designPreview"
                            title="Thumbnail Design Preview"
                            sandbox="allow-scripts allow-same-origin"
                        ></iframe>

                    </div>

                </div>


                <div class="preview-footer">

                    <span id="previewRatio">Ratio: 1:1</span>

                    <span id="previewResolution">
                        2160 × 2160 px
                    </span>

                </div>

            </section>

        </main>


        <!-- FOOTER -->
        <footer class="app-footer">
            <span>Thumbnail Designer.dev</span>
            <span>Design. Render. Export.</span>
        </footer>

    </div>

</body>
</html>
