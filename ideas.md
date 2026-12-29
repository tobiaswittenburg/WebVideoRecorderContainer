# Ideas

Possible features for future versions. These are not commitments, and they have not been checked in detail against the code.

## Quick wins

- [ ] **Readable times in Recordings:** local date and time, like the Scheduled table, instead of the raw UTC timestamp.
- [ ] **File size and duration** per recording, to spot a broken one at a glance.
- [ ] **Free disk space** shown in the UI.
- [ ] **Description in the filename,** e.g. `3sat_Alps-documentary_2027-01-05.mkv`.
- [ ] **Channel search or favorites,** since a playlist import makes the dropdown very long.

## Medium

- [ ] **Edit a schedule** instead of deleting and recreating it.
- [ ] **Padding:** start a few minutes early and end late, because broadcasts often run over.
- [ ] **Reliability:** reconnect or retry when a stream drops.
- [ ] **Notifications** (ntfy, email or webhook) when a recording finishes or fails.
- [ ] **Auto-cleanup:** delete old recordings after a set number of days, or keep only the last few of a series.
- [ ] **Play in the browser.** MKV doesn't play reliably there, so this needs conversion to MP4 or HLS.

## Big

- [ ] **TV guide (XMLTV/EPG):** browse programmes and record with one click, with the description filled in. Depends on a good guide source for the channels.
- [ ] **Series recording:** record every episode by title. Builds on the TV guide.
- [ ] **Login protection,** needed if the app should ever be reachable from outside the home network.

## Suggested next steps

1. Readable times with file size.
2. Padding.
3. Stream reconnect.
