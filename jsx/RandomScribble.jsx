/*
  RandomScribble.jsx for Adobe Illustrator
  Description: Create random path (scribble) with a given number of points
  Created: July, 2021
  Author: Sergey Osokin, email: hi@sergosokin.ru

  Original Idea: @femkeblanco https://community.adobe.com/t5/illustrator/any-easy-way-to-make-a-random-lines-like-this-one/td-p/12169984

  Installation: https://github.com/creold/illustrator-scripts#how-to-run-scripts

  Release notes:
  0.3.0 (2026-12-07)
  - Added scribble stretching to fill a set percentage of the container on both axes
  - Changed the scribble creation method
  - Minor improvements
  0.2.0 (2026-11-20)
  - Bezier handles are kept inside the artboard or selection bounds and stay
    collinear with their anchors, so points remain smooth
  - Added stroke width input
  - Added random stroke color checkbox
  - Minor improvements
  0.2.0 (2026-11-20)
  - Bezier handles are kept inside the artboard or selection bounds and stay
    collinear with their anchors, so points remain smooth
  - Added stroke width input
  - Added random stroke color checkbox
  - Minor improvements
  0.1.3 (2024-02-09) Removed input activation on Windows OS below CC v26.4
  0.1.2 (2022-09-14) Fixed input activation in Windows OS
  0.1.1 (2022-06-12) Fixed "Illustrator quit unexpectedly" error
  0.1.0 (2021-07-26) Initial version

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

// Main function
function main() {
  var SCRIPT = {
        name: 'Random Scribble',
        version: 'v0.3.0'
      };

  var CFG = {
        layer: 'Scribbles', // Layer name
        maxPoints: 500, // Maximum amount of the path points
        minFill: 5, // Minimum percent of the container size
        minStroke: 0.01, // Minimum stroke width
        maxStroke: 1000, // Maximum stroke width
        modKey: 'Q', // User modifier key for shortcuts
        units : getStrokeUnits(),
        aiVers: parseFloat(app.version),
        isMac: /mac/i.test($.os),
        uiMargins: [10, 15, 10, 10],
        uiOpacity: 0.98 // UI window opacity. Range 0-1
      };

  var SETTINGS = {
    name: SCRIPT.name.replace(/\s/g, '_') + '_data.json',
    folder: Folder.myDocuments + '/Adobe Scripts/'
  };

  if (!isCorrectEnv('version:16')) return;

  var doc = app.activeDocument;
  var docSel = app.selection;
  var activeAB = doc.artboards[doc.artboards.getActiveArtboardIndex()];
  var currTension = 0.5;
  var scribbles = [];
  var bounds = [];

  // Scale factor for Large Canvas mode
  CFG.sf = doc.scaleFactor ? doc.scaleFactor : 1;

  var tgtLayer;
  try {
    tgtLayer = doc.layers.getByName(CFG.layer);
    tgtLayer.visible = true;
    tgtLayer.locked = false;
  } catch (err) {
    tgtLayer = doc.layers.add();
    tgtLayer.name = CFG.layer;
  }
  
  // Get rectangle containers for scribbles
  if (docSel.length > 0 && docSel.typename != 'TextRange') {
    deselectGuides(docSel);
    var items = getItems(app.selection);
    app.selection = null;
    for (var i = 0; i < items.length; i++) {
      bounds.push(items[i].geometricBounds);
    }
  } else {
    bounds.push(activeAB.artboardRect);
  }

  // ==========================================
  //  DIALOG
  // ==========================================
  var win = new Window('dialog', SCRIPT.name + ' ' + SCRIPT.version);
      win.orientation = 'column';
      win.alignChildren = ['fill', 'fill'];
      win.opacity = CFG.uiOpacity;

  var wrapperRow = win.add('group');
      wrapperRow.orientation = 'row';
      wrapperRow.alignChildren = ['fill', 'fill'];
      wrapperRow.spacing = 15;

  var wrapperL = wrapperRow.add('group');
      wrapperL.orientation = 'column';
      wrapperL.alignChildren = ['fill', 'fill'];

  // ==========================================
  //  POINTS
  // ==========================================
  var pnlPoints = wrapperL.add('panel', undefined, 'Points');
      pnlPoints.orientation = 'column';
      pnlPoints.alignChildren = ['fill', 'fill'];
      pnlPoints.margins = CFG.uiMargins;

  var wrapperPt = pnlPoints.add('group');
      wrapperPt.orientation = 'row';
      wrapperPt.alignChildren = ['left', 'bottom'];

  var grpPoints = wrapperPt.add('group');
      grpPoints.orientation = 'row';
      grpPoints.alignChildren = ['fill', 'fill'];

  grpPoints.add('statictext', undefined, 'Number:');
  var etPoints = grpPoints.add('edittext', undefined, '4');
      etPoints.characters = 6;
  if (CFG.isMac || CFG.aiVers >= 26.4 || CFG.aiVers <= 17) {
    etPoints.active = true;
  }

  var chkClosed = wrapperPt.add('checkbox', undefined, 'C\u0332lose Path');
      chkClosed.value = true;

  // Tension
  var grpTension = pnlPoints.add('group');
      grpTension.orientation = 'row';
      grpTension.alignChildren = ['left', 'center'];

  grpTension.add('statictext', undefined, 'Tension:');
  var slTension = grpTension.add('slider', undefined, 0.5, 0, 1);
  var etTension = grpTension.add('edittext', undefined, 0.5);
      etTension.characters = 5;

  // Scale percentage
  var grpFill = pnlPoints.add('group');
      grpFill.orientation = 'row';
      grpFill.alignChildren = ['fill', 'bottom'];

  var chkScale = grpFill.add('checkbox', undefined, 'S\u0332cale Range');
      chkScale.value = false;

  var grpRange = grpFill.add('group');
      grpRange.orientation = 'row';
      grpRange.alignChildren = ['fill', 'center'];

  var etFillMin = grpRange.add('edittext', undefined, CFG.minFill);
      etFillMin.characters = 3;
      etFillMin.helpTip = 'Minimum share of\nthe container size ('
        + CFG.minFill + '-100%)';

  grpRange.add('statictext', undefined, '\u2013');

  var etFillMax = grpRange.add('edittext', undefined, 100);
      etFillMax.characters = 3;
      etFillMax.helpTip = 'Maximum share of\nthe container size ('
        + CFG.minFill + '-100%)';

  grpRange.add('statictext', undefined, '%');

  // ==========================================
  //  STROKE
  // ==========================================
  var pnlStroke = wrapperL.add('panel', undefined, 'Stroke');
      pnlStroke.orientation = 'row';
      pnlStroke.alignChildren = ['fill', 'bottom'];
      pnlStroke.margins = CFG.uiMargins;

  var grpWidth = pnlStroke.add('group');
      grpWidth.orientation = 'row';
      grpWidth.alignChildren = ['left', 'fill'];

  grpWidth.add('statictext', undefined, 'Width:');
  var etWidth = grpWidth.add('edittext', undefined, '1');
      etWidth.characters = 4;
  grpWidth.add('statictext', undefined, CFG.units);

  var chkRndColor = pnlStroke.add('checkbox', undefined, 'Ra\u0332ndom Color');
      chkRndColor.value = false;

  // ==========================================
  //  BUTTONS
  // ==========================================
  var wrapperR = wrapperRow.add('group');
      wrapperR.orientation = 'column';
      wrapperR.alignChildren = ['fill', 'top'];

  var btnRandomize = wrapperR.add('button', undefined, 'R\u0332andomize');
  var btnCancel, btnOk;
  if (CFG.isMac) {
      btnCancel = wrapperR.add('button', undefined, 'Cancel', { name: 'cancel' });
      btnOk = wrapperR.add('button', undefined, 'OK', { name: 'ok' });
  } else {
      btnOk = wrapperR.add('button', undefined, 'OK', { name: 'ok' });
      btnCancel = wrapperR.add('button', undefined, 'Cancel', { name: 'cancel' });
  }
  btnCancel.helpTip = 'Press Esc to Cancel';

  var lblInfo = wrapperR.add('statictext', undefined, 'Shortcuts:\n' + CFG.modKey + '+A/C/R/S', { multiline: true });
      lblInfo.alignment = ['fill', 'top'];
      lblInfo.graphics.foregroundColor = lblInfo.graphics.newPen(
        lblInfo.graphics.PenType.SOLID_COLOR, [0.5, 0.5, 0.5, 1], 1
      );

  var btnAbout = wrapperR.add('button', undefined, '?');
      btnAbout.alignment = ['right', 'bottom'];
      btnAbout.preferredSize = [16, 16];
      btnAbout.helpTip = 'About';

  win.defaultElement = btnRandomize;
  win.cancelElement = btnCancel;

  // ==========================================
  //  EVENTS
  // ==========================================
  loadSettings(SETTINGS);

  var applied = {
    points: etPoints.text * 1,
    tension: etTension.text * 1,
    width: etWidth.text * 1
  };

  etPoints.onChange = function () {
    this.text = strToAbsNum(this.text, 2);
    if (!isNewValue('points', this.text * 1)) return;
    regenerate();
  }

  bindStepperKeys(etPoints, 2, CFG.maxPoints);

  chkClosed.onClick = function () {
    for (var i = 0; i < scribbles.length; i++) {
      if (!isValidPath(scribbles[i])) continue;
      scribbles[i].isClosed = this.value;
      writePath(scribbles[i].path, scribbles[i].anchors, this.value, currTension, scribbles[i].bounds);
    }
    updateScreenView();
  }

  slTension.onChange = function () {
    currTension = Math.round(this.value * 10) / 10;
    if (parseFloat(etTension.text) != currTension) {
      etTension.text = currTension;
    }
    if (!isNewValue('tension', currTension)) return;
    applySmoothing();
    updateScreenView();
  }

  etTension.onChange = function () {
    currTension = Math.min(Math.max(strToAbsNum(this.text), 0), 1);
    this.text = currTension;
    if (Math.round(slTension.value * 10) / 10 != currTension) {
      slTension.value = currTension;
    }
    if (!isNewValue('tension', currTension)) return;
    applySmoothing();
    updateScreenView();
  }

  bindStepperKeys(etTension, 0, 1);

  chkScale.onClick = function () {
    grpRange.enabled = this.value;
    regenerate();
  };

  etFillMin.onChange = function () {
    var min = Math.max(strToAbsNum(this.text, CFG.minFill), CFG.minFill);
    var max = Math.min(strToAbsNum(etFillMax.text, 100), 100);
    if (min > max) min = max;
    this.text = min;
  };

  etFillMax.onChange = function () {
    var min = Math.max(strToAbsNum(etFillMin.text, CFG.minFill), CFG.minFill);
    var max = Math.min(strToAbsNum(this.text, 100), 100);
    if (max < min) max = min;
    this.text = max;
  };

  bindStepperKeys(etFillMin, CFG.minFill, 100);
  bindStepperKeys(etFillMax, CFG.minFill, 100);

  etWidth.onChange = function () {
    var stroke = getStrokeValue();
    this.text = stroke.val;
    if (!isNewValue('width', stroke.val)) return;
    for (var i = 0, len = scribbles.length; i < len; i++) {
      if (!isValidPath(scribbles[i])) continue;
      scribbles[i].path.strokeWidth = stroke.ptVal;
    }
    updateScreenView();
  }

  bindStepperKeys(etWidth, CFG.minStroke, 1000);

  chkRndColor.onClick = function () {
    var color = new CMYKColor();
    color.black = 100;
    var isRgb = /rgb/i.test(doc.documentColorSpace);
    for (var i = 0; i < scribbles.length; i++) {
      if (!isValidPath(scribbles[i])) continue;
      scribbles[i].path.strokeColor = this.value ? getRandomColor(isRgb) : color;
    }
    updateScreenView();
  }

  // Shortcut listener
  var keysList = new RegExp('^[' + CFG.modKey + 'ACRS]$', 'i');
  var keys = {};

  // Block shortcut keys inside text inputs
  blockInput(etPoints);
  blockInput(etTension);
  blockInput(etWidth);
  blockInput(etFillMin);
  blockInput(etFillMax);

  win.addEventListener('keydown', function(kd) {
    var key = kd.keyName;
    if (!key) return; // non-English layout
    if (keysList.test(key)) keys[kd.keyName] = true;
    if (keys[CFG.modKey]) {
      for (var k in keys) {
        if (k == 'A') chkRndColor.notify();
        if (k == 'C') chkClosed.notify();
        if (k == 'R') btnRandomize.notify();
        if (k == 'S') chkScale.notify();
      }
    }
  });

  win.addEventListener('keyup', function(kd) {
    var key = kd.keyName;
    if (key && keysList.test(key)) delete keys[kd.keyName];
  });

  btnRandomize.onClick = regenerate;

  btnCancel.onClick = function () {
    removePaths(scribbles);
    selectItems(docSel);
    keys = {};
    win.close();
  }

  btnOk.onClick = function () {
    var alive = [];
    for (var i = 0, len = scribbles.length; i < len; i++) {
      if (isValidPath(scribbles[i])) alive.push(scribbles[i].path);
    }
    try {
      selectItems(alive);
    } finally {
      keys = {};
      win.close();
    }
  }

  btnAbout.onClick = function () {
    var helpWin = new Window('dialog', 'About');
        helpWin.alignChildren = ['fill', 'top'];

    // Overview section
    var overviewPnl = helpWin.add('panel', undefined, 'Script Overview');
        overviewPnl.alignChildren = ['fill', 'fill'];
        overviewPnl.margins = CFG.uiMargins;

    var overviewText = overviewPnl.add('statictext', undefined,
        SCRIPT.name + ' ' + SCRIPT.version + '\n\n' +
        'Generates random scribble paths with a set number of anchor points. Select objects before running to draw one scribble inside each of their bounds.\n\n' +
        'Key Features:\n' +
        '\u2022 Set the amount of points\n' +
        '\u2022 Curve tension slider: 0 is a sharp polyline, 1 is full Catmull-Rom smoothing; handles stay inside the bounds and remain smooth\n' +
        '\u2022 Each scribble is scaled to a random share of the container size\n' +
        '\u2022 Stroke width field and a Random color checkbox (RGB/CMYK by document mode)\n' +
        '\u2022 Toggle closed/open path',
        { multiline: true });

    overviewText.preferredSize.width = 320;
    overviewText.preferredSize.height = CFG.aiVers > 16 ? 260 : 210;

    // Credit
    var authorPnl = helpWin.add('panel', undefined, 'Author');
        authorPnl.alignChildren = ['fill', 'top'];
        authorPnl.spacing = 15;
        authorPnl.margins = CFG.uiMargins;

    var authorWrapper = authorPnl.add('group');
        authorWrapper.orientation = 'column';
        authorWrapper.alignChildren = ['fill', 'top'];
        authorWrapper.spacing = 5;

    authorWrapper.add('statictext', undefined, '\u00A9 Sergey Osokin, 2021-2026');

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

  win.onShow = function () {
    regenerate();
  }

  win.onClose = function () {
    saveSettings(SETTINGS);
    if (!tgtLayer.pageItems.length) {
      tgtLayer.remove();
    }
  }

  /**
   * Remove existing scribbles and draw new ones
   * @returns {void}
   */
  function regenerate() {
    var stroke = getStrokeValue().ptVal;
    var fillRange = !chkScale.value ? [1, 1] :
    [
      strToAbsNum(etFillMin.text, CFG.minFill) / 100,
      Math.min(strToAbsNum(etFillMax.text, 100), 100) / 100
    ];
    removePaths(scribbles);
    process(
      bounds, scribbles, etPoints.text, chkClosed.value,
      stroke, currTension, chkRndColor.value, tgtLayer, fillRange
    );
  }

  /**
   * Re-apply smoothing to the existing paths
   * @returns {void}
   */
  function applySmoothing() {
    for (var i = 0, len = scribbles.length; i < len; i++) {
      var rec = scribbles[i];
      if (!isValidPath(rec)) continue;
      if (currTension > 0) {
        changePointType(rec.path, PointType.SMOOTH);
        setPointHandles(rec.path,
          buildHandleMap(rec.anchors, currTension, rec.isClosed, rec.bounds));
      } else {
        resetHandles(rec.path);
        changePointType(rec.path, PointType.CORNER);
      }
    }
  }

  /**
   * Read the stroke width field and bring it to document points.
   * @returns {Object} An object containing a clamped stroke width in UI units, and the width in points
   */
  function getStrokeValue() {
    var value = strToAbsNum(etWidth.text, 1);
    if (value < CFG.minStroke) value = CFG.minStroke;
    if (value > CFG.maxStroke) value = CFG.maxStroke;
    return {
      val: value,
      ptVal: convertUnits(value, CFG.units, 'pt') / CFG.sf
    }
  }

  /**
   * Handle keyboard input to shift numerical values
   * @param {EditText} input - The input element to which the event listener will be attached
   * @param {number} min - The minimum allowed value for the numerical input
   * @param {number} max - The maximum allowed value for the numerical input
   * @returns {void}
   */
  function bindStepperKeys(input, min, max) {
    input.addEventListener('keydown', function (kd) {
      var keyState = ScriptUI.environment.keyboardState;
      var step = keyState['shiftKey'] ? 10 : (keyState['altKey'] ? 0.1 : 1);
      var num = strToAbsNum(this.text, 2);
      this.text = num;
      if (kd.keyName == 'Down' || kd.keyName == 'LeftBracket') {
        this.text = (typeof min !== 'undefined' && (num - step) < min) ? min : num - step;
        kd.preventDefault();
        this.notify();
      }
      if (kd.keyName == 'Up' || kd.keyName == 'RightBracket') {
        this.text = (typeof max !== 'undefined' && (num + step) > max) ? max : num + step;
        kd.preventDefault();
        this.notify();
      }
    });
  }

  /**
   * Compare two values treating NaN as a regular value
   * @param {number|string} a - First value
   * @param {number|string} b - Second value
   * @returns {boolean} Returns true when both values match
   */
  function isSame(a, b) {
    if (a !== a && b !== b) return true;
    return a == b;
  }

  /**
   * Store the value in the applied state and report whether it is new
   * @param {string} key - Slot of the applied state
   * @param {number|string} value - New value
   * @returns {boolean} Returns true when the value differs from the last one
   */
  function isNewValue(key, value) {
    if (isSame(applied[key], value)) return false;
    applied[key] = value;
    return true;
  }

  /**
   * Block default keyboard behavior on an item while the modifier key defined
   * @param {Object} item - UI element
   * @returns {void}
   */
  function blockInput(item) {
    item.addEventListener('keydown', function(kd) {
      if (kd.keyName && kd.keyName.match(CFG.modKey)) {
        keys[kd.keyName] = true;
      }
      if (keys[CFG.modKey]) {
        kd.preventDefault();
      }
    });
  }

  /**
   * Set up a clickable text handler with hover effects and callback execution
   * @param {Object} text - The statictext object to attach handlers to
   * @param {Function} callback - The function to execute on click
   * @returns {void}
   */
  function setTextHandler(text, callback) {
    var isDarkUI = app.preferences.getRealPreference('uiBrightness') <= 0.5;
    var gfx = text.graphics;
    var colNormal = gfx.newPen(gfx.PenType.SOLID_COLOR, isDarkUI ? [0.8, 0.8, 0.8] : [0.3, 0.3, 0.3], 1); // Black
    var colHover = gfx.newPen(gfx.PenType.SOLID_COLOR, isDarkUI ? [0.27, 0.62, 0.96] : [0.08, 0.45, 0.9], 1); // Blue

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

  /**
   * Save UI options to a file
   * @param {Object} prefs - Object containing preferences
   * @returns {void}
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
    data.points = etPoints.text;
    data.closed = chkClosed.value;
    data.tension = etTension.text;
    data.scale = chkScale.value;
    data.fillMin = etFillMin.text;
    data.fillMax = etFillMax.text;
    data.stroke = etWidth.text;
    data.color = chkRndColor.value;

    f.write( stringify(data) );
    f.close();
  }

  /**
   * Load options from a file
   * @param {Object} prefs - Object containing preferences
   * @returns {void}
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
        etPoints.text = strToAbsNum(data.points, 4);
        chkClosed.value = data.closed === 'true';
        etTension.text = Math.min(Math.max(strToAbsNum(data.tension), 0), 1);
        slTension.value = parseFloat(etTension.text);
        chkScale.value = data.scale === 'true';
        etFillMin.text = Math.max(strToAbsNum(data.fillMin, CFG.minFill), CFG.minFill);
        etFillMax.text = Math.min(strToAbsNum(data.fillMax, 100), 100);
        if (etFillMin.text * 1 > etFillMax.text * 1) {
          etFillMax.text = etFillMin.text;
        }
        grpRange.enabled = chkScale.value;
        etWidth.text = strToAbsNum(data.stroke);
        chkRndColor.value = data.color === 'true';
        currTension = parseFloat(etTension.text);
      }
    } catch (err) {
      return;
    }
  }

  win.show();
}

/**
 * Get the stroke width units from Preferences > Units > Stroke
 * @returns {string} The units for stroke width
 */
function getStrokeUnits() {
  var key = app.preferences.getIntegerPreference('strokeUnits');
  var units = 'pt';
  switch (key) {
    case 0:
      units = 'in';
      break;
    case 1:
      units = 'mm';
      break;
    case 2:
      units = 'pt';
      break;
    case 3:
      units = 'pc';
      break;
    case 4:
      units = 'cm';
      break;
    case 6:
      units = 'px';
      break;
  }
  return units;
}

/**
 * Check if the environment is correct for running the script
 * @param {...string} checks - List of initial data for verification
 * @returns {boolean} Returns true if the environment is correct, false otherwise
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
        if (app.selection.length < rqdLen || selection.typename === 'TextRange') {
          alert('Too few objects are selected\nPlease select ' + rqdLen + ' path(s) and try again', 'Script error');
          return false;
        }
        break;
    }
  }

  return true;
}

/**
 * Convert a value from one unit of measurement to another
 * @param {number} value - The value to convert
 * @param {string} currUnits - The current units of the value
 * @param {string} newUnits - The units to convert the value to
 * @returns {number} The converted value
 */
function convertUnits(value, currUnits, newUnits) {
  return UnitValue(value, currUnits).as(newUnits);
}

/**
 * Deselect guide paths from a collection of items recursively
 * @param {Object|Array} coll - The collection of items to deselect guide paths from
 * @returns {void}
 */
function deselectGuides(coll) {
  var item = null;
  for (var i = 0, len = coll.length; i < len; i++) {
    item = coll[i];
    if (item.typename === 'GroupItem' && item.pageItems.length) {
      deselectGuides(item.pageItems);
    } else if (
      (item.hasOwnProperty('guides') && item.guides)
      || (item.typename === 'CompoundPathItem' && item.pathItems.length && item.pathItems[0].guides)) {
      item.selected = false;
    }
  }
}

/**
 * Get individual items from a collection
 * @param {Object|Array} coll - Collection of Illustrator items to filter
 * @param {Array} [results] - Accumulator shared by the recursive calls
 * @returns {Array} Flattened array of individual items
 */
function getItems(coll, results) {
  if (!results) results = [];
  for (var i = 0, len = coll.length; i < len; i++) {
    var item = coll[i];
    if (item.typename === 'GroupItem' && item.pageItems.length) {
      getItems(item.pageItems, results);
    } else {
      results.push(item);
    }
  }
  return results;
}

/**
 * Process dialog parameters
 * @param {Array} bounds - Rectangles [left, top, right, bottom] for scribbles
 * @param {Array} arr - Output collection of scribble records
 * @param {number} points - The amount of points per path
 * @param {boolean} isClosed - Closing the path
 * @param {number} stroke - The width of the stroke
 * @param {number} tension - Tension of the point handles
 * @param {boolean} isRandomColor - Give each new path a random stroke color
 * @param {Object} parent - Container (layer, group) for the new paths
 * @param {Array} [fillRange] - Optional [min, max] share of the container each path is scaled to
 * @returns {void}
 */
function process(bounds, arr, points, isClosed, stroke, tension, isRandomColor, parent, fillRange) {
  var color = new CMYKColor();
  color.black = 100;
  var isRgb = /rgb/i.test(app.activeDocument.documentColorSpace);
  points = parseInt(strToAbsNum(points, 2), 10);
  if (points < 2) points = 2;
  for (var i = 0; i < bounds.length; i++) {
    var rec = {
      bounds: bounds[i],
      isClosed: isClosed,
      anchors: []
    };
    rec.path = parent.pathItems.add();
    rec.path.stroked = true;
    rec.path.strokeWidth = stroke;
    rec.path.strokeDashes = [];
    rec.path.strokeColor = isRandomColor ? getRandomColor(isRgb) : color;
    rec.path.filled = false;

    for (var p = 0; p < points; p++) {
      rec.anchors.push(getPointIn(rec.bounds));
    }
    if (fillRange) spreadPoints(rec.anchors, fillRange, rec.bounds);
    writePath(rec.path, rec.anchors, rec.isClosed, tension, rec.bounds);
    arr.push(rec);
  }
  updateScreenView();
}

/**
 * Random anchor point inside a bounds rect
 * @param {Array} bounds - [left, top, right, bottom] rect
 * @returns {Array} [x, y] with fractional coordinates
 */
function getPointIn(bounds) {
  return [
    random(bounds[0], bounds[2]),
    random(bounds[3], bounds[1])
  ];
}

/**
 * Stretch an anchor set from its bbox center so both axes cover a random
 * share of the container, then shift the set back inside
 * @param {Array} anchors - [[x, y], ...] modified in place
 * @param {Array} range - [min, max] target share of the container size
 * @param {Array} bounds - [left, top, right, bottom] rect
 * @returns {void}
 */
function spreadPoints(anchors, range, bounds) {
  var n = anchors.length;
  if (n < 2) return;

  var loX = Math.min(bounds[0], bounds[2]);
  var hiX = Math.max(bounds[0], bounds[2]);
  var loY = Math.min(bounds[1], bounds[3]);
  var hiY = Math.max(bounds[1], bounds[3]);
  if (hiX - loX <= 0 || hiY - loY <= 0) return;

  // Current anchor extents
  var minX = anchors[0][0], maxX = anchors[0][0];
  var minY = anchors[0][1], maxY = anchors[0][1];
  for (var i = 1; i < n; i++) {
    if (anchors[i][0] < minX) minX = anchors[i][0];
    if (anchors[i][0] > maxX) maxX = anchors[i][0];
    if (anchors[i][1] < minY) minY = anchors[i][1];
    if (anchors[i][1] > maxY) maxY = anchors[i][1];
  }

  var cx = (minX + maxX) / 2;
  var cy = (minY + maxY) / 2;

  // Scale every axis to a random share, shrink or grow
  var halfX = random(range[0], range[1]) * (hiX - loX) / 2;
  var halfY = random(range[0], range[1]) * (hiY - loY) / 2;

  var midX = (loX + hiX) / 2;
  var midY = (loY + hiY) / 2;
  var slackX = Math.max((hiX - loX) / 2 - halfX, 0);
  var slackY = Math.max((hiY - loY) / 2 - halfY, 0);
  var dx = random(midX - cx - slackX, midX - cx + slackX);
  var dy = random(midY - cy - slackY, midY - cy + slackY);

  // A degenerate axis (all anchors nearly on one line) keeps its samples
  var sX = (maxX - minX > 0.0001) ? (halfX * 2) / (maxX - minX) : 1;
  var sY = (maxY - minY > 0.0001) ? (halfY * 2) / (maxY - minY) : 1;

  for (var j = 0; j < n; j++) {
    anchors[j] = [
      cx + (anchors[j][0] - cx) * sX + dx,
      cy + (anchors[j][1] - cy) * sY + dy
    ];
  }
}

/**
 * Replace all anchors and handles of a path
 * @param {Object} path - Target path item
 * @param {Array} anchors - [[x, y], ...]
 * @param {boolean} isClosed - Closing the path
 * @param {number} tension - Tension of the point handles
 * @param {Array} [bounds] - Optional [left, top, right, bottom] rect, keeps handles collinear and inside the rect
 * @returns {void}
 */
function writePath(path, anchors, isClosed, tension, bounds) {
  path.setEntirePath(anchors);
  path.closed = isClosed;
  if (tension > 0) {
    changePointType(path, PointType.SMOOTH);
    setPointHandles(path, buildHandleMap(anchors, tension, isClosed, bounds));
  } else {
    resetHandles(path);
    changePointType(path, PointType.CORNER);
  }
}

/**
 * Compute handle coordinates per path point
 * @param {Array} anchors - [[x, y], ...]
 * @param {number} tension - Catmull-Rom spline parameter, > 0
 * @param {boolean} isClosed - Closing the path
 * @param {Array} [bounds] - Optional [left, top, right, bottom] rect
 * @returns {Object} { lefts, rights } arrays parallel to path points;
 */
function buildHandleMap(anchors, tension, isClosed, bounds) {
  var n = anchors.length;
  var lastIdx = n - 1;
  var beforeLastIdx = lastIdx - 1;
  var lefts = [], rights = [];
  var j;

  for (j = 0; j < n; j++) {
    lefts.push(null);
    rights.push(null);
  }

  for (var i = 0; i <= lastIdx; i++) {
    if (!isClosed && i == lastIdx) break;
    var idx0, idx2, idx3;
    if (isClosed) {
      idx0 = (i == 0) ? lastIdx : i - 1;
      idx2 = (i == lastIdx) ? 0 : i + 1;
      idx3 = (i == lastIdx) ? 1 : (i == beforeLastIdx ? 0 : i + 2);
    } else {
      idx0 = (i == 0) ? 0 : i - 1;
      idx2 = i + 1;
      idx3 = (i == beforeLastIdx) ? i + 1 : i + 2;
    }

    // Right handle of point i: anchor + s * (next - prev) / (6 * tension)
    // An interior point owns two handles; the ends of an open path own one
    var dR = [
      (anchors[idx2][0] - anchors[idx0][0]) / (6 * tension),
      (anchors[idx2][1] - anchors[idx0][1]) / (6 * tension)
    ];
    var sR = (isClosed || i != 0)
      ? symmetricScale(anchors[i], dR, bounds)
      : rayScale(anchors[i], dR, bounds);
    rights[i] = [anchors[i][0] + sR * dR[0], anchors[i][1] + sR * dR[1]];

    // Left handle of point idx2: anchor + s * (prev - next2) / (6 * tension)
    var dL = [
      (anchors[i][0] - anchors[idx3][0]) / (6 * tension),
      (anchors[i][1] - anchors[idx3][1]) / (6 * tension)
    ];
    var sL = (isClosed || idx2 != lastIdx)
      ? symmetricScale(anchors[idx2], dL, bounds)
      : rayScale(anchors[idx2], dL, bounds);
    lefts[idx2] = [anchors[idx2][0] + sL * dL[0], anchors[idx2][1] + sL * dL[1]];
  }

  return { lefts: lefts, rights: rights };
}

/**
 * Write handle coordinates to existing path points
 * @param {Object} path - Target path item
 * @param {Object} handles - { lefts, rights } arrays parallel to pathPoints
 * @returns {void}
 */
function setPointHandles(path, handles) {
  var pts = path.pathPoints;
  for (var i = 0, len = pts.length; i < len; i++) {
    if (handles.lefts[i]) pts[i].leftDirection = handles.lefts[i];
    if (handles.rights[i]) pts[i].rightDirection = handles.rights[i];
  }
}

/**
 * Collapse both directions of every point to its own anchor, turning the path
 * into a sharp polyline without handles
 * @param {Object} path - Target path item
 * @returns {void}
 */
function resetHandles(path) {
  var pts = path.pathPoints;
  for (var i = 0, len = pts.length; i < len; i++) {
    var xy = pts[i].anchor;
    pts[i].leftDirection = xy;
    pts[i].rightDirection = xy;
  }
}

/**
 * Check that a script-created scribble is still alive and usable
 * @param {Object} rec - Scribble record { path, anchors, isClosed, bounds }
 * @returns {boolean} Returns true when the scribble path still exists and has points
 */
function isValidPath(rec) {
  try {
    return rec && rec.path && rec.path.typename === 'PathItem'
      && rec.path.pathPoints.length > 0;
  } catch (e) {
    return false;
  }
}

/**
 * Get random value in range
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @returns {number} Random value >= min and <= max
 */
function random(min, max) {
  return min + Math.random() * (max - min);
}

/**
 * Max scale s <= 1 so both anchor + s * d and anchor - s * d stay inside
 * the bounds rect. Used for interior points whose two handles must remain
 * collinear through the anchor
 * @param {Array} a - Anchor [x, y]
 * @param {Array} d - Handle offset [dx, dy]
 * @param {Array} b - Bounds [left, top, right, bottom]
 * @returns {number} Max scale factor
 */
function symmetricScale(a, d, b) {
  var s = 1;
  for (var k = 0; k < 2; k++) {
    var lo = Math.min(b[k], b[k + 2]);
    var hi = Math.max(b[k], b[k + 2]);
    var abs = Math.abs(d[k]);

    if (abs > 0) {
      var room = Math.max(Math.min(a[k] - lo, hi - a[k]), 0);
      s = Math.min(s, room / abs);
    }
  }
  return s;
}

/**
 * Max scale s <= 1 so the single handle anchor + s * d stays inside the
 * bounds rect. Used for the ends of an open path that own only one handle
 * @param {Array} a - Anchor [x, y]
 * @param {Array} d - Handle offset [dx, dy]
 * @param {Array} b - Bounds [left, top, right, bottom]
 * @returns {number} Max scale factor
 */
function rayScale(a, d, b) {
  var s = 1;
  for (var k = 0; k < 2; k++) {
    var lo = Math.min(b[k], b[k + 2]);
    var hi = Math.max(b[k], b[k + 2]);
    var abs = Math.abs(d[k]);
    if (abs > 0) {
      var room = (d[k] > 0) ? (hi - a[k]) : (a[k] - lo);
      s = Math.min(s, Math.max(room, 0) / abs);
    }
  }
  return s;
}

/**
 * Change the type of path point
 * @param {Object} path - Target path
 * @param {string} type - Either a curve or a corner
 * @returns {void}
 */
function changePointType(path, type) {
  var pts = path.pathPoints;
  for (var i = 0, len = pts.length; i < len; i++) {
    pts[i].pointType = type;
  }
}

/**
 * Remove generated paths
 * @param {Array} recs - Collection of scribble records, emptied in place
 * @returns {void}
 */
function removePaths(recs) {
  var list = recs || [];
  for (var i = list.length - 1; i >= 0; i--) {
    try { list[i].path.remove(); } catch (e) {}
    list.splice(i, 1);
  }
}

/**
 * Convert string to absolute number
 * @param {string} str - input data
 * @param {number} def - default value if the string don't contain digits
 * @returns {number} The converted number
 */
function strToAbsNum(str, def) {
  if (arguments.length == 1 || def == undefined) def = 1;
  str = String(str).replace(/,/g, '.').replace(/[^\d.]/g, '');
  str = str.split('.');
  str = str[0] ? str[0] + '.' + str.slice(1).join('') : '';
  if (isNaN(str) || !str.length) return parseFloat(def);
  else return parseFloat(str);
}

/**
 * Get a random color
 * @param {boolean} isRgb - Is the RGB document mode
 * @returns {Object} RGBColor or CMYKColor
 */
function getRandomColor(isRgb) {
  var color;
  if (isRgb) {
    color = new RGBColor();
    color.red = Math.round(Math.random() * 255);
    color.green = Math.round(Math.random() * 255);
    color.blue = Math.round(Math.random() * 255);
  } else {
    color = new CMYKColor();
    color.cyan = Math.round(Math.random() * 100);
    color.magenta = Math.round(Math.random() * 100);
    color.yellow = Math.round(Math.random() * 100);
  }
  return color;
}

/**
 * Fast select an array of Illustrator items by temporarily grouping them
 * @param {Array} arr - Array of items to select
 * @returns {void}
 */
function selectItems(arr) {
  // Validate input
  if (!arr || Object.prototype.toString.call(arr) !== '[object Array]' || !arr.length) return;

  // Create temp layer and group
  var tempLayer = app.activeDocument.layers.add();
  tempLayer.name = '__tempSelectionLayer__';
  var tempGroup = tempLayer.groupItems.add();

  // Store pairs of placeholder and original items
  var pairs = [];
  for (var i = 0; i < arr.length; i++) {
    try {
      var tempItem = tempLayer.pathItems.add();
      tempItem.move(arr[i], ElementPlacement.PLACEBEFORE);
      arr[i].move(tempGroup, ElementPlacement.PLACEATEND);
      pairs.push({ placeholder: tempItem, original: arr[i] });
    } catch (err) {
      if (tempItem) tempItem.remove(); // Cleanup on error
    }
  }

  // Select the group
  try { 
    tempGroup.selected = true;
  } catch (err) {}

  // Restore original positions and cleanup
  for (var j = pairs.length - 1; j >= 0; j--) {
    var pair = pairs[j];
    try {
      pair.original.move(pair.placeholder, ElementPlacement.PLACEBEFORE);
      pair.placeholder.remove();
    } catch (err) {
      try { pair.placeholder.remove(); } catch (e) {} // Silent cleanup
    }
  }

  // Remove temp group and layer
  try { tempGroup.remove(); } catch (err) {}
  try { tempLayer.remove(); } catch (err) {}
}

/**
 * Force a refresh of the active document's view in Adobe Illustrator
 * @returns {void}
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
  app.executeMenuCommand('edge');
  app.executeMenuCommand('edge');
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
} catch (e) {}