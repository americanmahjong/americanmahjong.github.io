# American Mahjong website

GitHub Pages builds this site by itself. After every change, wait one or two minutes and refresh the website.

## Add a new article
1. Open the `_templates` folder and open `article-template.md`. Copy all the text.
2. Go back and open the `_posts` folder. Choose **Add file**, then **Create new file**.
3. Name the file with today's date and the address you want, like this: `2027-02-15-mahjong-for-seniors.md`
4. Paste the text. Change the title, the Google title, the description and the article.
5. Choose **Commit changes**.

The article appears on the Blog page and in the sitemap by itself. Its address will be `/mahjong-for-seniors`.

Tile codes for `tiles:` and `tiles.html`: `1c` to `9c` Craks, `1b` to `9b` Bams, `1d` to `9d` Dots, `n e w s` winds, `dr dg dw` dragons, `f1` to `f8` Flowers, `j` joker.

## Change something
* Your email: open `_config.yml` and write it between the quotes after `email:`.
* Menu: `_data/menu.yml`
* Main page text: `_includes/home-text.md`. Main page title, description and questions: top of `index.html`.
* Other pages: the `.md` files in the main folder.

## Please do not delete
* Your Google verification file, `google....html`
* `_config.yml`, `_layouts`, `_includes`, `_data` and `assets`

## The game
* `assets/js/rules.js` rules and computer players, `assets/js/card.js` the 43 hands
* `assets/js/game.js` screen and controls, `assets/js/table3d.js` 3D table, `assets/js/sound.js` sounds
* Rule tests, for developers: `node _tests/rules-test.mjs 1000`

Fonts and the 3D library have free licenses. See `LICENSES.txt`.
