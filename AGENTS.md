# gelap: notes for agents

Gelap (repos `dark-sound-*`) has a web, an iOS and an Android version. **The page is only changed in `../dark-sound-web`.** Then run `node ../dark-sound-web/tools/test.js` and
`python3 ../dark-sound-web/tools/sync_apps.py`, and build both apps. `dark-sound-ios/Web` and `dark-sound-android/assets` are copies.

| Folder | What it is |
|---|---|
| `dark-sound-web` | The page, the tools and the main README |
| `dark-sound-ios` | Swift shell, `id.situs.gelap` |
| `dark-sound-android` | Java shell, `id.situs.gelap` |

The apps call `gelapTurn(degrees)`, growing to the right. The page tells them when a test starts and ends (`awake`), and on iOS also `buzz`.
Use plain scripts, not ES modules: the apps load the page from files.
