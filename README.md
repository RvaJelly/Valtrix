# owner-folder

The files of Ryan's Desktop folder "Voltrix - Everything you need", kept here so his PC can refresh the folder by
itself. `owner/sync/Update-VoltrixFolder.ps1` runs on his PC (scheduled task "Voltrix folder update", installed once
by `owner/sync/Install-VoltrixFolderUpdate.ps1`): it fetches this branch, copies everything under `owner/` into the
Desktop folder, and never deletes a file or writes into "09 Company documents".

This branch holds no app code and never merges into main. Nothing private goes here: no ID numbers, email
addresses, passwords or keys.
