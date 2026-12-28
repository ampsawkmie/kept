# Setting up Kept

Do steps 1 to 4 on a computer. Do step 5 on your iPhone.

## 1. Make a GitHub account
Sign up for a free account at https://github.com. Turn on two-factor authentication when it offers it.

## 2. Put the app online
1. Make a new repository called `kept`. Choose **Public**.
2. Choose **uploading an existing file**, drag in every file from this folder, and press **Commit changes**.
3. Open **Settings**, then **Pages**. Under **Branch**, pick `main` and `/ (root)`, then **Save**.
4. After a few minutes the app is at `https://YOUR-USERNAME.github.io/kept/`.

This repository is public, but it holds only the empty app. Your entries never go here.

## 3. Make the private journal
Make a second repository called `kept-journal`. Choose **Private**. Leave it empty.

## 4. Make the access key
1. On GitHub, press your picture, then **Settings**, **Developer settings**, **Personal access tokens**, **Fine-grained tokens**, **Generate new token**.
2. Name it `Kept` and pick how long it lasts. The app warns you before it ends.
3. Under **Repository access**, choose **Only select repositories** and pick `kept-journal`.
4. Under **Permissions**, add **Contents** and set it to **Read and write**.
5. Generate it and copy it. GitHub shows it only once.

Treat the key like a password. Paste it only into Kept. If it's lost, delete it on GitHub and make another.

## 5. On your iPhone
1. Open the app's address in **Safari**.
2. Press **Share**, then **Add to Home Screen**.
3. Open Kept **from the new icon**, not from Safari. The two keep separate entries.
4. Tap the cloud button at the top right. Enter your username, `kept-journal` and the key, then **Connect**.
5. Keep one test entry with a photo, and check that it appears in `kept-journal` on GitHub.

## If you lose or change your phone
Repeat step 5 with a new key. Connecting restores every entry and photo.

## Bringing in Apple Journal
1. In the Journal app, open **All Entries**, tap **More**, then **Export**. On some iPhones it's in **Settings**, **Apps**, **Journal**, **Export All Journal Entries**. Save the ZIP to Files.
2. In Kept, tap the cloud button and choose **Bring in entries**, then pick the ZIP.
3. Look over where each entry will go, then bring them in. Text and photos come across; videos and recordings don't.

The ZIP is read on your phone. What you bring in is backed up to `kept-journal` like any other entry. Choosing the same ZIP again adds only what isn't there yet.

A quote that opens with its author's name on a line of its own gets that name as its heading. One that opens with "Thoughts" is kept as your own. A first line that is only a label, such as "Quotes" or "Mindset", is taken out. For quotes already in Kept, open **Words** and tap the card at the top to look over the names first.

## Installing a newer version of the app
In the public `kept` repository, choose **Add file**, then **Upload files**, and drag in the new files. They replace the old ones. Wait a few minutes, then open Kept twice: the first opening fetches the new version and the second shows it. Your entries stay where they are. The icon changes only if you add the app to the Home Screen again, so leave it unless your backup is up to date.

## Good to know
- Backup runs while the app is open. Entries made offline are sent the next time you open it with a connection.
- Use it on one phone. Two devices don't stay in step by themselves.
- Deleted entries stay in the private repository, so they can be brought back.
- Deleting the Home Screen icon deletes the entries on the phone. The backup is not affected.
- `kept-journal/entries` holds one text file per entry, and `photos` holds the pictures. A file such as `year-2026` holds the year's name, five moments and letter. The app keeps the letter closed, but the file is plain text, so don't open it early.
