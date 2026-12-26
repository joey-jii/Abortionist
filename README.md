# Fruit slicing game for your background.html

1. Put your `homepage.html` (and anything it uses) in `WebUI/`.
2. `WebUI/background.html` is your page with the game added. It replaces your copy.
3. Put pictures in `fruits/fruit1.png` ... `fruit13.png` and `bombs/bomb1.png` ... `bomb7.png`.
4. Keep `WebUI`, `js`, `fruits` and `bombs` side by side.

Points per fruit: 5, 8, 10, 15, 20, then 25, 30 and so on. Pieces of one fruit share the count,
and one swipe through several of its pieces counts once.
Three missed fruits or one bomb ends the game. High scores are saved in the browser.

Sounds are in `sounds/` and are played from `js/sound_data.js`
(rebuild with `python3 tools/make_sounds.py`; needs numpy and ffmpeg).
