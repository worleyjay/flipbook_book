# Flipbook Book 1.0.0

Drupal 10.3+ / Drupal 11 custom module for displaying .docx and .xlsx
documents in a book-style HTML reader. Three entry points share the same
viewer: file formatter, Media reference formatter, and configurable block.

## Installation

1. Extract the ZIP so the module directory is in the Drupal codebase:
   `docroot/modules/custom/flipbook_book` (Acquia), or
   `web/modules/custom/flipbook_book` (standard Composer).
2. From the Drupal project root, install the two browser libraries on a
   network-enabled development machine:
   ```sh
   bash docroot/modules/custom/flipbook_book/scripts/install-assets.sh
   ```
   Substitute web/ for docroot/ as appropriate. The script downloads
   Mammoth 1.9.1 and SheetJS CE 0.20.3, copies their browser builds and
   license notices into assets/. Alternatively, obtain approved builds
   of mammoth.browser.min.js and xlsx.full.min.js and place them in assets/.
   Review versions, licenses and dependencies against your security policy.
   The archives are not bundled in this ZIP. No CDN requests are made
   while site visitors read documents. Commit the local JS assets before
   deploying to Acquia. Clear caches after adding or updating assets.
3. Enable:
   ```sh
   drush en flipbook_book -y
   drush cr
   ```
   With DDEV, prefix these commands with ddev.

## Option 1 - Media (recommended)

- Structure > Media types > Document > Manage fields: edit the file field.
  Add docx and xlsx to the allowed file extensions if needed.
- Add a document through Content > Media > Add media > Document.
- On your content type's Manage display, configure the document Media
  reference field with **Flipbook Book - Media Document**.
- Alternatively, set the Media type's own file field formatter to
  **Flipbook Book - File**, and render the Media entity using that view mode.
  This works with Media embeds that render that view mode.
- The formatter resolves the Media source field dynamically, including custom
  field names. It supports file-based media, not remote URLs or other sources.

## Option 2 - Direct file field

Add a File field to a content type and allow docx and xlsx. On Manage display,
choose **Flipbook Book - File**.

## Option 3 - Block

Structure > Block layout > Place block > Flipbook Book. Configure the source:

- Existing Media document: autocomplete an existing Word or Excel Media item.
- Upload a public file: upload the document directly using the managed file
  field. Select this source explicitly.

Save the block and select its visibility and region. The block stores entity
IDs; IDs and uploaded files do not travel with configuration exports. On
another environment, migrate the documents first and confirm IDs, or reselect
the source. Direct uploads are permanently retained public files; old uploads
are not deleted when replaced or when a block is removed, to avoid deleting
shared documents. Manage old uploads manually in Drupal's Files area after
checking references. Prefer Media for normal lifecycle management.

## Viewer

- Page-turn animations, previous/next, arrow keys while focused on the toolbar,
  readable page status, responsive layout, and reduced-motion support.
- Read all pages mode for continuous reading and printing. Download the
  original remains available when JavaScript is disabled or preview fails.
- Word uses a semantic HTML approximation, grouped by top-level blocks and
  text length. Exact pagination, page breaks, headers/footers, fonts and
  complex layout are not guaranteed. Long paragraphs and tables may scroll.
  Inline supported raster images are retained when converted by Mammoth.
- Excel shows visible worksheets, divided into groups of 25 rows. It preserves
  displayed cell values (where available) rather than recalculating formulas.
  It does not preserve the Excel print layout, charts, merged-cell layouts,
  hidden rows/columns or complex styling. Hidden sheets are omitted from the
  preview, not from the downloadable original.
- Preview guards: 25 MB original file size, up to 500 generated pages,
  up to 150,000 spreadsheet cells, up to 100 columns. Large or malformed
  documents can fail or consume browser resources before these limits apply.
  Password-protected documents and .doc/.xls are not supported.
- Content is processed in the visitor's browser and reconstructed into
  whitelisted HTML elements for Word; Excel values are inserted as text.
  Only embedded raster images and explicit HTTP(S)/mailto links are retained.
  Restrict uploads to trusted editors; compressed file expansion is not fully
  bounded by the download limit. Do not upload confidential documents into
  public://, where direct downloads are public regardless of block visibility.
  For private Media/file fields the viewer respects Drupal access checks,
  with actual file download governed by Drupal's private file handling.
- No standalone accessibility compliance claim is made. Test the generated
  content and original documents with keyboard, screen readers, zoom and
  your site's theme before public deployment.

## Verification checklist

- Install assets, enable module and clear caches. Confirm no missing JS or PHP
  errors in browser console and Drupal logs.
- Test a DOCX with multiple headings, paragraphs, lists, images and tables.
- Test an XLSX with two worksheets and more than 25 rows; try wide tables.
- Test file field, Media reference, Media view mode, block Media selection,
  block direct upload, AJAX rendering and multiple viewers on the same page.
- Toggle Read all pages, reduced motion and use keyboard navigation.
- Test anonymous and authenticated access for public/private documents;
  verify denied media renders no URL. Test a missing file and missing parser.
- Re-test with CSS and JS aggregation enabled in production-like environment.
- This package was checked for JavaScript and shell syntax, YAML parsing and
  archive integrity. A working Drupal/PHP runtime and third-party assets
  were not available for a live installation test.
