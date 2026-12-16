# owner-folder

The files of Ryan's Desktop folder "Voltrix - Everything you need", kept here so his PC can refresh the folder by
itself. `owner/sync/Update-VoltrixFolder.ps1` runs on his PC (scheduled task "Voltrix folder update", installed once
by `owner/sync/Install-VoltrixFolderUpdate.ps1`): it fetches this branch, copies everything under `owner/` into the
Desktop folder, and never deletes a file or writes into "09 Company documents".

This branch holds no app code and never merges into main. Nothing private goes here: no ID numbers, email
addresses, passwords or keys.

`source/` holds the HTML the folder's own PDFs are made from. To refresh them: edit the HTML, build the site at the
live main commit (`node site/build.mjs --out <dir>/site-dist --quiet`, for the legal pages), run
`node source/make-pdfs.mjs <dir>` where `<dir>` has `src/` (this source folder), `site-dist/` and `owner/`, then commit
the new PDFs under `owner/` and push. Ryan's PC picks them up within 4 hours. `SKIP_LEGAL=1 node source/make-pdfs.mjs <dir>`
leaves the four legal PDFs untouched (they change only when the live Terms change) and needs no `site-dist/`.

The registered office address is private (Ryan, 16 December 2026): nothing here names the street, the town or the
postcode. The 14 October PDFs under `owner/10 Your system/` (01 to 09, plus that folder's "00 Start here.pdf") have no
HTML source here; on 16 December the town was removed from two of them with a small PyMuPDF script.
