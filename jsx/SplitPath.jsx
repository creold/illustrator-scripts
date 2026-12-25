/*
  SplitPath.jsx for Adobe Illustrator
  Description: Script for subtract Shapes from Paths. Pathfinder in Illustrator does not do it
  Requirements: Adobe Illustrator CS6 and above
  Created: July, 2018
  Author: Sergey Osokin, email: hi@sergosokin.ru

  Installation: https://github.com/creold/illustrator-scripts#how-to-run-scripts

  Release notes:
  2.0.0 (2026-10-20)
  - Added Divide method: keeps both outside and inside line parts
  - Added icon buttons (hotkeys 1-3)
  - Results are grouped as Outside / Inside
  - Minor improvements
  1.3.1 (2024-02-09) Removed input activation on Windows OS below CC v26.4
  1.3.0 (2023-06-07) Fixed expand command when script is launched via Action
  1.2.0 (2023-10-10) Added option to save the original filled path
  1.1.2 (2023-10-10) Fixed input activation in Windows OS
  1.1.1 Fixed "Illustrator quit unexpectedly" error
  1.1.0 (2020-08-30) Minor improvements
  1.0.0 (2018-08-06) Two script files merged in one. Added GUI: choose 2 methods - analogues of the Pathfinder panel
  0.1.0 (2018-07-16) Initial version (old name 'pathSubtract'). Manual preparation document. 2 separate script files for run

  Donate (optional):
  If you find this script helpful, you can buy me a coffee
  - via Buymeacoffee: https://www.buymeacoffee.com/aiscripts
  - via CloudTips: https://pay.cloudtips.ru/p/b81d370e
  - via Donatty https://donatty.com/sergosokin
  - via DonatePay https://new.donatepay.ru/en/@osokin
  - via YooMoney https://yoomoney.ru/to/410011149615582

  NOTICE:
  Tested with Adobe Illustrator CC 2019-2027 (Mac/Win).
  This script is provided "as is" without warranty of any kind.
  Free to use, not for sale

  Released under the MIT license
  http://opensource.org/licenses/mit-license.php

  Check my other scripts: https://github.com/creold
*/

//@target illustrator
app.preferences.setBooleanPreference('ShowExternalJSXWarning', false); // Fix drag and drop a .jsx file

function main() {
  var SCRIPT = {
        name: 'SplitPath',
        version: 'v2.0.0'
      };

  var CFG = {
        iconSize: 40, // Side of the square icon buttons in pixels
        uiMargins: [10, 15, 10, 8],
        aiVers: parseFloat(app.version),
        isMac: /mac/i.test($.os)
      };

  var TOOLTIP = { 
        minus: 'Minus Front\nKeep line parts outside\nthe cutter shape\nShortcut: 1',
        intersect: 'Intersect\nKeep line parts inside\nthe cutter shape\nShortcut: 2',
        divide: 'Divide\nKeep both outside\nand inside parts\nShortcut: 3',
      };

  var SETTINGS = {
    name: SCRIPT.name.replace(/\s/g, '_') + '_data.json',
    folder: Folder.myDocuments + '/Adobe Scripts/'
  };

  if (!isCorrectEnv('version:16', 'selection')) return;

  var info = checkSources(app.selection);

  // ==========================================
  //  DIALOG
  // ==========================================
  var win = new Window('dialog', SCRIPT.name + ' ' + SCRIPT.version);
      win.orientation = 'column';
      win.alignChildren = ['fill', 'fill'];

  // Action icon buttons
  var grpActions = win.add('group');
      grpActions.orientation = 'row';
      grpActions.alignment = 'center';
      grpActions.spacing = 10;

  // Graphic appearance
  var isDarkTheme = isDarkUI();
  var ink = isDarkTheme ? [0.85, 0.85, 0.85, 1] : [0.25, 0.25, 0.25, 1];
  var hover = isDarkTheme ? [1, 1, 1, 0.05] : [0, 0, 0, 0.1];

  addIconButton(grpActions, 'minus', TOOLTIP.minus, CFG.iconSize, ink, hover, runAction);
  addIconButton(grpActions, 'intersect', TOOLTIP.intersect, CFG.iconSize, ink, hover, runAction);
  addIconButton(grpActions, 'divide', TOOLTIP.divide, CFG.iconSize, ink, hover, runAction);

  var chkSaveCutter = win.add('checkbox', undefined, 'Keep Cutter Shapes');
  chkSaveCutter.helpTip = 'Keep the cutting shapes\nafter the operation.\nLines are cut either way\nShortcut: 4'

  // Focus a control so the dialog receives key events
  if (CFG.isMac || CFG.aiVers >= 26.4 || CFG.aiVers <= 17) {
    chkSaveCutter.active = true;
  }

  var grpFooter = win.add('group');
      grpFooter.alignment = ['fill', 'center'];
      grpFooter.margins = [0, 0, 0, CFG.uiMargins[3]];

  var btnAbout = grpFooter.add('button', undefined, '?');
      btnAbout.alignment = ['left', 'center'];
      btnAbout.preferredSize = [16, 16];
      btnAbout.helpTip = 'About';

  var btnClose = grpFooter.add('button', undefined, 'Close', {name: 'cancel'});
      btnClose.alignment = ['right', 'center'];

  win.defaultElement = grpActions.children[0];
  win.cancelElement = btnClose;

  // ==========================================
  //  EVENTS
  // ==========================================
  loadSettings(SETTINGS);

  win.addEventListener('keydown', function(kd) {
    var key = kd.keyName;
    if (/^(numpad)?1$/i.test(key)) runAction('minus');
    if (/^(numpad)?2$/i.test(key)) runAction('intersect');
    if (/^(numpad)?3$/i.test(key)) runAction('divide');
    if (/^(numpad)?4$/i.test(key)) chkSaveCutter.notify();
  });

  btnAbout.onClick = function () {
    var helpWin = new Window('dialog', 'About');
        helpWin.alignChildren = ['fill', 'top'];

    // Overview section
    var overviewPnl = helpWin.add('panel', undefined, 'Script Overview');
        overviewPnl.alignChildren = ['fill', 'fill'];
        overviewPnl.margins = CFG.uiMargins;

    var overviewText = overviewPnl.add('statictext', undefined,
        SCRIPT.name + ' ' + SCRIPT.version + '\n\n' +
        'Cuts contour lines with a filled shape on top, which the Pathfinder panel cannot do. ' +
        'Select the lines and the cutting shape, then click an action.\n\n' +
        'Actions:\n' +
        '\u2022 Minus Front (1): keep line parts outside the shape\n' +
        '\u2022 Intersect (2): keep line parts inside the shape\n' +
        '\u2022 Divide (3): keep both, grouped as Outside and Inside\n\n' +
        'Notes:\n' +
        '\u2022 An open filled top shape is closed automatically\n' +
        '\u2022 With no filled shape, the top object is filled black if it has an area\n' +
        '\u2022 Keep Cutter Shapes leaves a copy of the original shape\n\n' +
        'Icons: Masahiro Takano (github.com/swwwitch)',
        { multiline: true });

    overviewText.preferredSize.width = 310;
    overviewText.preferredSize.height = CFG.aiVers > 16 ? 310 : 280;

    // Credit
    var authorPnl = helpWin.add('panel', undefined, 'Author');
        authorPnl.alignChildren = ['fill', 'top'];
        authorPnl.spacing = 15;
        authorPnl.margins = CFG.uiMargins;

    var authorWrapper = authorPnl.add('group');
        authorWrapper.orientation = 'column';
        authorWrapper.alignChildren = ['fill', 'top'];
        authorWrapper.spacing = 5;

    authorWrapper.add('statictext', undefined, '\u00A9 Sergey Osokin, 2026');

    var mailWrapper = authorWrapper.add('group');
        mailWrapper.spacing = 5;
    mailWrapper.add('statictext', undefined, 'Contact:');
    var mailText = mailWrapper.add('statictext', undefined, 'hi@sergosokin.ru');

    var paidWrapper = authorPnl.add('group');
        paidWrapper.orientation = 'column';
        paidWrapper.alignChildren = ['fill', 'top'];
        paidWrapper.spacing = 5;

    paidWrapper.add('statictext', undefined, 'Paid scripts:');

    var bmcWrapper = paidWrapper.add('group');
        bmcWrapper.spacing = 5;
    bmcWrapper.add('statictext', undefined, '\u2022');
    var bmcText = bmcWrapper.add('statictext', undefined, 'buymeacoffee.com/aiscripts/extras');
    bmcWrapper.add('statictext', undefined, '(USD)');

    var roboWrapper = paidWrapper.add('group');
        roboWrapper.spacing = 5;
    roboWrapper.add('statictext', undefined, '\u2022');
    var roboText = roboWrapper.add('statictext', undefined, 'aiscripts.robo.market');
    roboWrapper.add('statictext', undefined, '(RUB)');

    var freeWrapper = authorPnl.add('group');
        freeWrapper.orientation = 'column';
        freeWrapper.alignChildren = ['fill', 'top'];
        freeWrapper.spacing = 5;

    freeWrapper.add('statictext', undefined, 'Free scripts:');

    var gitText = freeWrapper.add('statictext', undefined, 'github.com/creold');

    var helpBtns = helpWin.add('group');
        helpBtns.alignment = 'right';
    var helpOk = helpBtns.add('button', undefined, 'OK', { name: 'ok' });
    helpOk.onClick = helpWin.close;

    setTextHandler(mailText, function () {
      openURL('mailto:hi@sergosokin.ru');
    });

    setTextHandler(bmcText, function () {
      openURL('https://buymeacoffee.com/aiscripts/extras');
    });

    setTextHandler(roboText, function () {
      openURL('https://aiscripts.robo.market');
    });

    setTextHandler(gitText, function () {
      openURL('https://github.com/creold');
    });

    helpWin.center();
    helpWin.show();
  };

  // ==========================================
  //  HELPERS
  // ==========================================
  /**
   * Set up a clickable text handler with hover effects and callback execution
   * @param {Object} text - The statictext object to attach handlers to
   * @param {Function} callback - The function to execute on click
   */
  function setTextHandler(text, callback) {
    var isDarkTheme = isDarkUI();
    var gfx = text.graphics;
    var colNormal = gfx.newPen(gfx.PenType.SOLID_COLOR, isDarkTheme ? [0.8, 0.8, 0.8] : [0.3, 0.3, 0.3], 1); // Black
    var colHover = gfx.newPen(gfx.PenType.SOLID_COLOR, isDarkTheme ? [0.27, 0.62, 0.96] : [0.08, 0.45, 0.9], 1); // Blue

    gfx.foregroundColor = colNormal;

    // Hover effect: change color on mouseover
    text.addEventListener('mouseover', function () {
      gfx.foregroundColor = colHover;
      text.notify('onDraw');
    });

    // Revert color to normal
    text.addEventListener('mouseout', function () {
      gfx.foregroundColor = colNormal;
      text.notify('onDraw');
    });

    // Execute callback on click if provided
    text.addEventListener('mousedown', function () {
      if (typeof callback === 'function') callback(text);
    });
  }

  function runAction(type) {
    if (!info.hasCutter) {
      alert('Error\nThe top object cannot be used as a cutter. Put a shape on top', 'Script Error');
      return;
    }

    if (type !== 'minus' && !info.hasLine) {
      alert('Error\nTo use Intersect or Divide, add at least one line to the selection', 'Script Error');
      return;
    }

    ungroup(app.selection);
    if (chkSaveCutter.value) saveCutterShapes(info.cutTop);
    prepareCutter(info.cutTop);

    if (type === 'minus') {
      minusFrontOp();
      var outerGroup = wrapInGroup(app.selection, 'Outside');
      app.selection = [outerGroup];
    } else if (type === 'intersect') {
      intersectOp();
      var innerGroup = wrapInGroup(app.selection, 'Inside');
      app.selection = [innerGroup];
    } else {
      divideOp();
    }

    win.close();
  }

  /**
   * Save UI options to a file
   * @param {Object} prefs - Object containing preferences
   */
  function saveSettings(prefs) {
    if (!Folder(prefs.folder).exists) {
      Folder(prefs.folder).create();
    }

    var f = new File(prefs.folder + prefs.name);
    f.encoding = 'UTF-8';
    f.open('w');

    var data = {};
    data.win_x = win.location.x;
    data.win_y = win.location.y;
    data.saveCutter = chkSaveCutter.value;

    f.write( stringify(data) );
    f.close();
  }

  /**
   * Load options from a file
   * @param {Object} prefs - Object containing preferences
   */
  function loadSettings(prefs) {
    var f = File(prefs.folder + prefs.name);
    if (!f.exists) return;

    try {
      f.encoding = 'UTF-8';
      f.open('r');
      var json = f.readln();
      f.close();
      try { var data = new Function('return (' + json + ')')(); }
      catch (err) { return; }

      if (typeof data != 'undefined') {
        win.location = [
          data.win_x && !isNaN(parseInt(data.win_x)) ? parseInt(data.win_x) : 300,
          data.win_y && !isNaN(parseInt(data.win_y)) ? parseInt(data.win_y) : 300
        ];
        chkSaveCutter.value = data.saveCutter === 'true';
      }
    } catch (err) {
      return;
    }
  }

  btnClose.onClick = win.close;

  win.onClose = function () {
    saveSettings(SETTINGS);
  };

  win.show();
}

/**
 * Check if the environment is correct for running the script
 * @param {...string} checks - List of initial data for verification
 * @returns {boolean} Return true if the environment is correct, false otherwise
 */
function isCorrectEnv() {
  var args = ['app', 'document'];
  args.push.apply(args, arguments);

  for (var i = 0; i < args.length; i++) {
    var arg = args[i].toString().toLowerCase();
    switch (true) {
      case /app/g.test(arg):
        if (!/illustrator/i.test(app.name)) {
          alert('Wrong application\nRun script from Adobe Illustrator', 'Script error');
          return false;
        }
        break;
      case /version/g.test(arg):
        var rqdVers = parseFloat(arg.split(':')[1]);
        if (parseFloat(app.version) < rqdVers) {
          alert('Wrong app version\nSorry, script only works in Illustrator v.' + rqdVers + ' and later', 'Script error');
          return false;
        }
        break;
      case /document/g.test(arg):
        if (!app.documents.length) {
          alert('No documents\nOpen a document and try again', 'Script error');
          return false;
        }
        break;
      case /selection/g.test(arg):
        var rqdLen = parseFloat(arg.split(':')[1]);
        if (app.selection.length < rqdLen || app.selection.typename === 'TextRange') {
          alert('Too few objects are selected\nPlease select ' + rqdLen + ' path(s) and try again', 'Script error');
          return false;
        }
        break;
    }
  }

  return true;
}

/**
 * Find out whether the selection has cutter shapes and lines.
 * Without any cutter, the topmost path becomes one if it encloses an area
 * @param {Array} coll - Collection of Illustrator items to filter
 * @returns {Object} Flags: hasCutter, hasLine, cutTop
 */
function checkSources(coll) {
  var paths = [];
  getPaths(coll, paths);

  var info = { hasCutter: false, hasLine: false, cutTop: false };

  for (var i = 0, len = paths.length; i < len; i++) {
    if (isCutter(paths[i], i === 0)) {
      info.hasCutter = true;
    } else {
      info.hasLine = true;
    }
  }

  if (!info.hasCutter && paths.length) {
    info.hasCutter = info.cutTop = true;
    info.hasLine = paths.length > 1;
  }

  return info;
}

/**
 * Get paths from a collection
 * @param {Object|Array} coll - Collection of Illustrator items to filter
 * @param {Array} [results] - Accumulator shared by the recursive calls
 * @returns {Array} Flattened array of paths
 */
function getPaths(coll, results) {
  if (!results) results = [];
  for (var i = 0, len = coll.length; i < len; i++) {
    var item = coll[i];
    if (item.typename === 'GroupItem' && item.pageItems.length) {
      getPaths(item.pageItems, results);
    } else if (item.typename === 'PathItem' ||
        (item.typename === 'CompoundPathItem' && item.pathItems.length)) {
      results.push(item);
    }
  }

  return results;
}

/**
 * Check if a path is a cutter shape: filled and closed.
 * The topmost filled shape may be open, it gets closed later
 * @param {PathItem|CompoundPathItem} item - Path to check
 * @param {boolean} isTop - True for the topmost selected path
 * @returns {boolean} True for a cutter shape
 */
function isCutter(item, isTop) {
  var path = item.typename === 'CompoundPathItem' ? item.pathItems[0] : item;
  return path.filled && (path.closed || isTop);
}

/**
 * Check whether the Illustrator UI theme is dark
 * @returns {boolean} True for a dark theme
 */
function isDarkUI() {
  try {
    return app.preferences.getRealPreference('uiBrightness') <= 0.5;
  } catch (err) {
    return false;
  }
}

/*
 * Pathfinder icons by Masahiro Takano (@swwwitch)
 * Released under the MIT license: http://opensource.org/licenses/mit-license.php
 */

/**
 * Add a square button with a drawn Pathfinder icon
 * @param {Object} parent - Container
 * @param {string} type - "minus", "intersect" or "divide"
 * @param {Object} tip - Localized help tip
 * @param {number} side - Button width and height in pixels
 * @param {Array} ink - Shape color [r, g, b, a]
 * @param {Array} hover - Overlay color under the mouse cursor [r, g, b, a]
 * @param {Function} action - Called with the type on click
 * @returns {Object} The button
 */
function addIconButton(parent, type, tip, side, ink, hover, action) {
  var btn = parent.add('iconbutton', undefined, undefined, {style: 'toolbutton'});
  var size = [side, side];
  btn.preferredSize = size;
  btn.minimumSize = size;
  btn.maximumSize = size;
  btn.helpTip = tip;

  btn.onDraw = function (state) {
    var g = this.graphics;
    // The background stays transparent, only hover adds an overlay
    if (state && state.mouseOver) {
      g.newPath();
      g.rectPath(0, 0, size[0], size[1]);
      g.fillPath(g.newBrush(g.BrushType.SOLID_COLOR, hover));
    }
    drawPathfinderIcon(g, type, ink, side);
  };
  btn.onClick = function () {
    action(type);
  };

  return btn;
}

/**
 * Draw a square Pathfinder icon (design by Masahiro Takano) on a 46x46 grid.
 * Cutouts are left unpainted to keep the background transparent
 * @param {Object} g - Target graphics
 * @param {string} type - "minus", "intersect" or "divide"
 * @param {Array} ink - Shape color
 * @param {number} size - Icon side in pixels
 */
function drawPathfinderIcon(g, type, ink, size) {
  var brush = g.newBrush(g.BrushType.SOLID_COLOR, ink);
  var pen = g.newPen(g.PenType.SOLID_COLOR, ink, 2);

  // Scale grid units to pixels. Round edges, not sizes, to avoid seams
  function px(value) {
    return Math.round(value * size / 46);
  }

  function addRect(x, y, w, h) {
    g.newPath();
    g.rectPath(px(x), px(y), px(x + w) - px(x), px(y + h) - px(y));
  }

  function fill(x, y, w, h) {
    addRect(x, y, w, h);
    g.fillPath(brush);
  }

  function stroke(x, y, w, h) {
    addRect(x, y, w, h);
    g.strokePath(pen);
  }

  if (type === 'minus') {
    fill(7, 7, 22, 10); // Back square without the overlap
    fill(7, 17, 10, 12);
    stroke(17, 17, 22, 22);
  } else if (type === 'intersect') {
    stroke(7, 7, 22, 22);
    stroke(17, 17, 22, 22);
    fill(17, 17, 12, 12);
  } else {
    // Both squares with a 2px gap around the overlap
    fill(7, 7, 22, 9);
    fill(7, 16, 9, 13);
    fill(30, 17, 9, 13);
    fill(17, 30, 22, 9);
    fill(18, 18, 10, 10);
  }
}

/**
 * Recursively move items out of groups and sublayers
 * @param {Object|Array} coll - Items or container to process
 */
function ungroup(coll) {
  var arr = getInnerItems(coll);

  if (arr.length < 1) {
    coll.remove();
    return;
  }

  var item = null;
  for (var i = 0, len = arr.length; i < len; i++) {
    item = arr[i];
    try {
      if (item.parent.typename !== 'Layer') {
        item.move(coll, ElementPlacement.PLACEBEFORE);
      }
      if (item.typename === 'GroupItem' || item.typename === 'Layer') {
        ungroup(item);
      }
    } catch (err) { }
  }

  updateScreenView();
}

/**
 * Get direct child items and sublayers
 * @param {Object|Array} coll - Items or container
 * @returns {Array} Children
 */
function getInnerItems(coll) {
  var childsArr = [];
  if (Object.prototype.toString.call(coll) === '[object Array]') {
    childsArr.push.apply(childsArr, coll);
  } else {
    for (var i = 0, piLen = coll.pageItems.length; i < piLen; i++) {
      childsArr.push(coll.pageItems[i]);
    }
  }
  if (coll.layers) {
    for (var l = 0, lyrLen = coll.layers.length; l < lyrLen; l++) {
      childsArr.push(coll.layers[l]);
    }
  }
  return childsArr;
}

/**
 * Keep unselected copies of the cutter shapes before they are consumed
 * @param {boolean} cutTop - True if the topmost path becomes a cutter
 */
function saveCutterShapes(cutTop) {
  var paths = [];
  getPaths(app.selection, paths);

  for (var i = 0, len = paths.length; i < len; i++) {
    if (isCutter(paths[i], i === 0) || (cutTop && i === 0)) {
      paths[i].duplicate().selected = false;
    }
  }
}

/**
 * Turn the topmost shape into a valid cutter: fill it if requested and force close it
 * @param {boolean} cutTop - True to apply a black fill and remove the stroke
 */
function prepareCutter(cutTop) {
  var paths = [];
  getPaths(app.selection, paths);

  var top = paths[0];
  if (!top || !(cutTop || isCutter(top, true))) return;

  var paths = top.typename === 'CompoundPathItem' ? top.pathItems : [top];
  var color = new RGBColor();
  color.red = 0; color.green = 0; color.blue = 0;

  for (var i = 0, len = paths.length; i < len; i++) {
    var path = paths[i];
    if (cutTop) {
      path.filled = true;
      path.fillColor = color;
      path.stroked = false;
      path.opacity = 100;
    }
    path.closed = true;
  }
}

/**
 * Minus Front: cut the selected lines with the top filled shape via Live Paint
 */
function minusFrontOp() {
  app.executeMenuCommand('Make Planet X');
  updateScreenView();
  app.executeMenuCommand('Expand Planet X');
  var sel = app.selection;
  if (sel[0].groupItems.length) {
    sel[0].groupItems[sel[0].groupItems.length - 1].remove();
  }
  ungroup(app.selection);
}

/**
 * Intersect: keep line segments inside the filled shapes
 * by running cutPaths() against an inverted cutter
 */
function intersectOp() {
  var saveSel = [];
  var saveFill = [];

  saveState(saveSel, saveFill);
  var cutterRect = addOversizeRect();
  var tmpGroup = app.selection[0].layer.groupItems.add();
  tmpGroup.move(app.selection[0], ElementPlacement.PLACEBEFORE);

  for (var i = saveFill.length - 1; i >= 0; i--) {
    saveFill[i].move(tmpGroup, ElementPlacement.PLACEATBEGINNING);
  }
  cutterRect.move(tmpGroup, ElementPlacement.PLACEATBEGINNING);

  app.selection = tmpGroup;
  updateScreenView();

  // Create a intersect cutter shape
  app.executeMenuCommand('Live Pathfinder Minus Back');
  app.executeMenuCommand('expandStyle');
  ungroup(app.selection);
  
  var saveGroup = wrapInGroup(saveSel, '');
  saveGroup.selected = true;
  ungroup(saveGroup);

  updateScreenView();

  minusFrontOp();
}

/**
 * Divide: cut the lines and put outer and inner segments into two groups
 */
function divideOp() {
  var sourcesGroup = wrapInGroup(app.selection, 'Sources');
  var copiesGroup = sourcesGroup.duplicate();
  copiesGroup.name = 'Copies';

  // Outer segments: Minus Front on the originals
  app.selection = [sourcesGroup];
  ungroup(app.selection);
  minusFrontOp();
  var outerGroup = wrapInGroup(app.selection, 'Outside');

  // Inner segments: Intersect on the copies
  app.selection = [copiesGroup];
  ungroup(app.selection);
  intersectOp();
  var innerGroup = wrapInGroup(app.selection, 'Inside');

  // Leave both groups selected
  app.selection = [outerGroup, innerGroup];
}

/**
 * Split the selection into lines and cutter shapes
 * @param {Array} sel - Receives lines
 * @param {Array} fills - Receives filled closed shapes
 */
function saveState(sel, fills) {
  var paths = [];
  getPaths(app.selection, paths);

  for (var i = 0, len = paths.length; i < len; i++) {
    if (isCutter(paths[i], false)) {
      fills.push(paths[i]);
    } else {
      sel.push(paths[i]);
    }
  }
}

/**
 * Create a filled rectangle slightly larger than the selection
 * @returns {PathItem} The new rectangle
 */
function addOversizeRect() {
  var sel = app.selection;

  if (sel.length) {
    // Used code from FitArtboardToArt.jsx by Darryl Zurn
    var bnds = sel[0].visibleBounds;
    for (var i = 1, len = sel.length; i < len; i++) {
      var grpBnds = sel[i].visibleBounds;
      if (grpBnds[0] < bnds[0]) bnds[0] = grpBnds[0];
      if (grpBnds[1] > bnds[1]) bnds[1] = grpBnds[1];
      if (grpBnds[2] > bnds[2]) bnds[2] = grpBnds[2];
      if (grpBnds[3] < bnds[3]) bnds[3] = grpBnds[3];
    }
  }

  var top = bnds[1] + 1;
  var left = bnds[0] - 1;
  var width = bnds[2] - bnds[0] + 2;
  var height = bnds[1] - bnds[3] + 2;

  var color = new RGBColor();
  color.red = 0; color.green = 0; color.blue = 0;
  var rect = sel[0].layer.pathItems.rectangle(top, left, width, height);
  rect.filled = true;
  rect.fillColor = color;
  rect.stroked = false;
  rect.opacity = 100;

  return rect;
}

/**
 * Move items into a new named group, preserving their stacking order
 * @param {Array} items - Items to group, topmost first
 * @param {string} name - Group name
 * @returns {GroupItem|null} The new group, or null if there is nothing to group
 */
function wrapInGroup(items, name) {
  if (!items.length) return null;

  var group = items[0].layer.groupItems.add();
  group.name = name;
  group.move(items[0], ElementPlacement.PLACEBEFORE);

  for (var i = items.length - 1; i >= 0; i--) {
    try {
      items[i].move(group, ElementPlacement.PLACEATBEGINNING);
    } catch (err) { }
  }

  if (!group.pageItems.length) {
    group.remove();
    return null;
  }

  return group;
}

/**
 * Force a refresh of the active document's view in Adobe Illustrator
 */
function updateScreenView() {
  var doc, currView, currCenter;
  try {
    doc = app.activeDocument;
    currView = doc.views[0];
    currCenter = currView.centerPoint.slice();
    currView.centerPoint = [currCenter[0] + 0.001, currCenter[1]];
    currView.centerPoint = currCenter;
  } catch (err) {}
}

/**
 * Serialize a JavaScript plain object into a JSON-like string
 * @param {Object} obj - The object to serialize
 * @returns {string} A JSON-like string representation of the object
 */
function stringify(obj) {
  var json = [];
  for (var key in obj) {
    if (obj.hasOwnProperty(key)) {
      var value = obj[key].toString();
      value = value
        .replace(/\t/g, "\t")
        .replace(/\r/g, "\r")
        .replace(/\n/g, "\n")
        .replace(/"/g, '\"');
      json.push('"' + key + '":"' + value + '"');
    }
  }
  return "{" + json.join(",") + "}";
}

/**
 * Open a URL in the default web browser
 * @param {string} url - The URL to open in the web browser
 * @returns {void}
 */
function openURL(url) {
  var path = Folder.myDocuments + '/Adobe Scripts/';
  if (!Folder(path).exists) Folder(path).create();
  var html = new File(path + '/aisLink.html');
  html.open('w');
  var htmlBody = '<html><head><META HTTP-EQUIV=Refresh CONTENT="0; URL=' + url + '"></head><body> <p></body></html>';
  html.write(htmlBody);
  html.close();
  html.execute();
}

// Run script
try {
  main();
} catch (err) {}