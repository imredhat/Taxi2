# Local admin assets

These browser distributions are served locally, not from a runtime CDN.

- CKEditor 5 **49.0.0**: npm `ckeditor5`; UMD browser bundle, CSS, Persian translations. See `ckeditor5-49.0.0/LICENSE.md`.
- DataTables **2.3.7**: npm `datatables.net` and `datatables.net-dt`; see `datatables-2.3.7/License.txt` (MIT).
- jQuery **3.7.1**: npm `jquery`; see `jquery-3.7.1/LICENSE.txt` (MIT).

CKEditor runs in self-hosted open-source mode with `CKEDITOR_LICENSE_KEY=GPL` unless configured otherwise. This does not change the project's license. Confirm GPL compatibility before distribution, or configure a commercial self-hosting license. Premium collaboration, Word/PDF export and AI plugins are not installed or activated. No paid account or subscription has been created.

Official licensing: https://ckeditor.com/docs/ckeditor5/latest/getting-started/licensing/license-key-and-activation.html

The application uses only the open-source plugins exported by the local CKEditor bundle. Do not replace this bundle with the CDN commercial distribution while keeping the GPL configuration.
