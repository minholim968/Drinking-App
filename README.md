# NightStride (Strava-style Drinking Social App)

NightStride is a Strava-inspired social app for nightlife tracking.

## What the app does

- Lets users choose from a list of alcoholic beverages.
- Lets users log how many drinks of a selected type they had.
- Lets users upload photos from their night (including mobile camera capture where supported).
- Lets users create groups to share drink logs and photo memories with friends.
- Shows a social feed that combines drink activities and photo memories.
- Provides a timeline view of the night, similar to Strava activity progression.
- Supports reactions and comments on each activity post.
- Includes an editable profile card (name, bio, avatar initials).
- Includes a friend leaderboard to mimic Strava-like social motivation.

## Product structure (inspired by Strava)

- **Activity-first feed** in the center of the app.
- **Night timeline** that visualizes the order of drink/photo activities.
- **Performance summary panel** with drink stats and trends.
- **Social/groups panel** for group creation and sharing context.
- **Friend leaderboard** for weekly social engagement points.
- **Memories strip** showing recent photo highlights.

## Tech

- Plain HTML, CSS, and JavaScript (no build step needed).
- LocalStorage persistence for drinks, photos, groups, feed data, reactions, comments, and profile settings.

## Run locally

Because this is a static app, you can open `index.html` directly, or serve it with a simple local server:

```bash
python -m http.server 8080
```

Then visit:

```txt
http://localhost:8080
```

## Notes

- Uploaded photos are stored in browser local storage for MVP simplicity.
- Large numbers of high-resolution photos can exceed browser storage limits.
