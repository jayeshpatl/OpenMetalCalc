# OpenMetalCalc

An independent, offline metal-mass calculator for engineering students, fabricators and estimators. No accounts, telemetry, network requests or proprietary business datasets are required.

## Developer demo

[Watch the 57-second walkthrough](https://jayeshpatl.github.io/OpenMetalCalc/#developer-demo) and explore [open contribution opportunities](https://github.com/jayeshpatl/OpenMetalCalc/issues). The walkthrough is optional and may require internet access when using the standalone offline file.

## Quick start

Open `index.html` in a browser (keep core.js and app.js next to it), or generate the portable single-file application:

```sh
npm run build
```

Open `OpenMetalCalc.html`. To use the core calculations with Node:

```js
const m = require('./core.js');
console.log(m.pipe(60.32, 3.91, 7.9).kgPerM);
```

For a complete example with a material list and CSV export, see the [worked workshop estimate](docs/workshop-estimate.md).

## Included

- Ideal tube nesting clearance in mm, including diametral/radial clearance and interference; no fit certification.
- Circular pipes and tubes: custom dimensions or limited nominal stainless pipe size/schedule lookup.
- Square/rectangular hollow sections: ideal sharp-corner model.
- Flat flange rings and discs: simple circular through bolt holes with geometry checks.
- Solid round, square, rectangular and hex bars; custom plates (width, length, thickness); ideal pipe bends and straight concentric reducer shells.
- Product-family navigation: pipes/tubes, butt-weld fittings, forged fittings, flanges, plates/sheets and rods/bars. Planned subtypes are explicitly labelled and are not selectable calculators.
- Mass-to-length, available mass to whole pieces and remainder, mm-to-inch and kg-to-lb conversion.
- Material/BOM list with CSV export and formula-injection protection for text cells. It can be kept in the browser on request, or saved to a project file.
  Select **Group by material and shape** to see piece, mass and priced-value subtotals across sizes. Custom densities stay separate from named materials and use their unrounded g/cm³ values. A blank price is excluded, while a zero price counts. Use one currency throughout. Switch grouping off to edit the list. CSV always contains the original lines.
- Typical editable density inputs, piece quantity and optional price per kg.

## Calculations and limits

All geometric dimensions use mm except per-piece length (m). Density is in g/cm³. Cross-sectional area × density / 1000 gives kg/m; volume in mm³ × density / 1,000,000 gives kg. Pipe area = πt(D−t). Actual weight differs due to dimensional tolerances, welds, corner radii, temperature, density and machining. Reference dimensions are limited nominal estimates, not a replacement for a current verified standard or supplier drawing. Flat flange excludes hubs, raised faces and complex reliefs. Bend uses constant circular section swept along a circular centerline. Reducer is a straight frustum model with constant radial wall, not a formed fitting model. BOM values assume all priced lines use the same currency and are not tax/discount calculations. This is **not** a pressure design tool, certification tool, or standards compliance checker.

### Keeping the material list

The list is gone when the page is closed or reloaded, unless **Keep this list in this browser** is ticked. The page then saves every change in the browser's local storage; nothing is sent anywhere. On the next visit, choose **Restore saved list** or **Delete saved list**. Restoring puts the saved lines before any lines you've already added. Clearing the box deletes the saved list too.

Anyone who uses the same browser profile can see a saved list. A browser may also delete it, for example when site data is cleared or a private window is closed, so export a CSV for your records. When the list is open in two tabs, only the tab that changed it last goes on saving. The other one saves again once you tick the box or restore the list there.

A saved list has at most 1000 lines and 1,000,000 characters, and its totals must be numbers the browser can hold. A list beyond that is not saved, and the page says so.

### Project files

**Save project** downloads `openmetalcalc-project.json`: the shape, its dimensions, the material, the density, the price per kg and the material list. **Open project** reads such a file and asks before it replaces the current inputs and list. The file stays on your device; nothing is sent anywhere. The blank yield, tube clearance, available weights and unit converter are not in it.

The page checks the whole file first. If a value is missing or out of range, or the shape can't be calculated, nothing changes and the page says why. The limits are those of a saved list: 1000 lines and 1,000,000 characters. If **Keep this list in this browser** is ticked, the opened list replaces the one saved there.

```json
{
  "format": "openmetalcalc-project",
  "version": 1,
  "inputs": {
    "shape": "bar",
    "fields": { "od": 50, "length": 1, "pieces": 2 },
    "material": "Carbon steel (typical)",
    "density": 7.85,
    "rate": null
  },
  "rows": []
}
```

### Perforated sheet

Enter the number of circular through-holes **per sheet**, their common diameter in mm and the number of sheets. The calculator subtracts the total hole area from width × length. It shows gross and removed mass per sheet and the percentage of the face that is open. The total weight, price and material list use the net mass of all sheets. Set the hole count to zero for a solid sheet.

For a 100 × 50 × 2 mm sheet at 8 g/cm³, the solid volume is 10 cm³ and the mass is 80 g. Four 10 mm holes remove 100π mm² of face area (6.283%) and 0.2π cm³ of material. Each sheet weighs about 74.973 g after perforation. Three sheets add about 0.225 kg to the list.

This area estimate cannot verify hole placement, spacing, overlap or edge margins. Check the actual drawing separately.

### Rectangular blank yield

In **Plate / flat stock**, enter the stock dimensions, then the blank dimensions and the spacing or kerf in mm. Results are per plate. The material list, price and total weight still describe the uncut stock.

Each row needs one fewer gap than blanks. Divide (stock width + gap) by (blank width + gap) and round down. Repeat along the length, then multiply. Allowing rotation compares two complete grids and keeps the orientation entered on a tie. The estimate excludes edge trim, mixed orientations and irregular nesting.

For example, a 1000 × 2000 mm plate fits 12 blanks of 400 × 300 mm at zero spacing, or 15 on a rotated 3 × 5 grid. Subtracting those blanks leaves 200,000 mm², equivalent to 7.9 kg at 5 mm thickness and 7.90 g/cm³. Leftover area includes any material lost to the kerf.

## Reference provenance

- Stainless nominal pipe sizes: S.K. Fitting Valve dimensional reference (a limited subset of common sizes, not an official standard edition): https://www.skfitting.com/en/standard-hub/asme-b36-19-pipe-dimensions/
- Inconel 600/625 and Incoloy 825: public BSEE report 509aa, Table 3: https://www.bsee.gov/sites/bsee.gov/files/tap-technical-assessment-program/509aa.pdf
- Monel 400: https://www.specialmetals.com/documents/technical-bulletins/monel-alloy-400.pdf
- Hastelloy C-276: https://haynesintl.com/wp-content/uploads/2024/09/c-276.pdf
- Titanium Grade 2: https://www.smithsadvanced.com/assets/pdf/cp-grade-2-titanium-tube.pdf
- Stainless 304L, 316L, duplex, generic carbon steel and aluminium: typical estimation densities, not grade-specific certified constants. User can override every value.

Trade names belong to their respective owners. Reference data are factual values attributed to their sources; source documents are not redistributed or licensed by this project.

## Development

Node.js 18 or later. No package installation required.

```sh
npm test
npm run build
```

See [CONTRIBUTING.md](CONTRIBUTING.md), [ROADMAP.md](ROADMAP.md), and [CHANGELOG.md](CHANGELOG.md). MIT license applies to original project code; see reference provenance for external data.

## Roadmap

- Additional sourced schedule families with edition-specific provenance.
- Rounded-corner hollow section estimates.
- Metric/imperial input mode and pressure-independent fitting geometry.
- Validated CSV import, bulk calculations and flexible reporting.
- Accessibility and translations.

## Optional browser smoke test

The dependency-free formula tests run locally. The optional browser test requires Node.js 22+, Playwright and Chromium:

```sh
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
npm run test:browser
```

The browser test is designed for CI; browser execution also requires working browser binaries.
