# Dark Sound for iOS

The iPhone and iPad app of [Dark Sound](../dark-sound-web/README.md): a small Swift shell (iOS 17 and later) around the page in `Web/`. It tells the page which way
you turn, buzzes when you find a ghost, and keeps the screen on during a test. It also plays with the silent switch on.

`Web/` is a copy. Change `../dark-sound-web`, then run `python3 ../dark-sound-web/tools/sync_apps.py`.

Build: open `DarkSound.xcodeproj` in Xcode and press Run. For a real iPhone, choose your team under Signing & Capabilities.

The Simulator has no motion sensor, so there the test stops after the countdown with a message. Turning is not tested on a real iPhone yet.
