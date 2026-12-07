/*
  RectanglesToStrokedLines.jsx for Adobe Illustrator
  Description: Converts selected rectangular path items into two-point lines with a stroke
              whose weight equals the shorter side of the source rectangle
  Created: November, 2026
  Author: Sergey Osokin, email: hi@sergosokin.ru

  Inspired by "Rectangle2Line" by kamiseto (https://kamiseto.hatenadiary.org, 2009)
  and script by Ten A (https://ten-artai.com/2023/01/3918/, 2023)

  Installation: https://github.com/creold/illustrator-scripts#how-to-run-scripts

  Release notes:
  0.1 (2026-11-25) Initial version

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

// CONFIG
var CFG = {
  ANGLE_TOLERANCE: 3.0, // Allowed deviation from the 90 degrees corner angle, in degrees
  SQUARE_TOLERANCE: 0.01, // Two adjacent sides whose lengths are closer are treated as a square
  MAX_HANDLE_DEV: 0.1, // Maximum perpendicular deviation (pt) of a control handle from its segment line
  MAX_HANDLE_RATIO: 0.1, // Maximum handle deviation as a fraction of the largest side of the shape
  MIN_SIDE_LENGTH: 0.1, // Minimum side length (pt); shorter shapes are ignored
  REMOVE_SOURCE: true, // true - remove the rectangle after conversion, false - keep the rectangle
  SHOW_LOG: true // true - Show script log
};

// MAIN
function main() {
  if (!isCorrectEnv('selection:1')) return;

  var paths = getPaths(app.selection);
  var lines = [];
  var converted = 0;
  var skipReasons = {};

  for (var i = 0, length = paths.length; i < length; i++) {
    var result = convertRectangle(paths[i]);

    if (result.line === null) {
      var reason = result.reason || 'Unknown';
      skipReasons[reason] = (skipReasons[reason] || 0) + 1;
      continue;
    }

    lines.push(result.line);
    converted++;
  }
  if (lines.length) {
    app.selection = null;
    selectItems(lines);
  }

  if (CFG.SHOW_LOG) {
    var message = 'Converted ' + converted + ' rectangle(s) out of ' + paths.length +
                  ' path item(s) found in the selection';

    // Add skip reasons if any
    var reasonKeys = Object.keys(skipReasons);
    if (reasonKeys.length > 0) {
      message += '\n\nSkipped reasons:';
      for (var j = 0; j < reasonKeys.length; j++) {
        message += '\n  - ' + reasonKeys[j] + ': ' + skipReasons[reasonKeys[j]];
      }
    }

    alert(message, 'Results');
  }
}

/**
 * Check if the environment is correct for running the script
 * @param {...string} [arguments] - List of initial data for verification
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
 * Get paths from a collection of Illustrator PageItems, recursively including
 * paths within groups and compounds
 * @param {PageItems|Array} coll - The collection of Illustrator PageItems
 * @returns {Array} An array containing the paths from the provided collection
 */
function getPaths(coll) {
  var results = [];

  for (var i = 0, len = coll.length; i < len; i++) {
    var item = coll[i];
    if (item.typename === 'GroupItem' && item.pageItems.length) {
      results = [].concat(results, getPaths(item.pageItems));
    } else if (item.typename === 'CompoundPathItem' && item.pathItems.length) {
      results = [].concat(results, getPaths(item.pathItems));
    } else if (item.typename === 'PathItem') {
      if (item.clipping || item.guides || !item.editable) continue;
      results.push(item);
    }
  }

  return results;
}

/**
 * Convert one rectangular path item into a two-point stroked line
 * @param {PathItem} item - Candidate rectangle (must be closed with 4 anchors)
 * @returns {PathItem|null} The converted line, or null if conversion failed
 */
function convertRectangle(item) {
  try {
    if (item.pathPoints.length !== 4) {
      return { line: null, reason: 'not 4 points' };
    }

    var straightCheck = hasStraightSegments(item);
    if (!straightCheck.passed) {
      return { line: null, reason: straightCheck.reason };
    }

    var anchors = getAnchors(item);
    if (anchors === null) {
      return { line: null, reason: 'anchor extraction failed' };
    }

    var data = getRectangleData(anchors);
    if (data.error) {
      return { line: null, reason: data.error };
    }

    var line = item.layer.pathItems.add();
    line.setEntirePath([
      [data.lineStart.x, data.lineStart.y],
      [data.lineEnd.x, data.lineEnd.y]
    ]);

    // Copy style
    line.name = item.name;
    line.filled = false;
    line.stroked = true;
    line.strokeCap = StrokeCap.BUTTENDCAP;

    try {
      line.strokeColor = getLineColor(item);
    } catch (colorError) {
      line.strokeColor = setDefaultColor();
    }

    line.strokeWidth = data.strokeWidth;
    line.blendingMode = item.blendingMode;
    line.strokeOverprint = item.fillOverprint;
    line.opacity = item.opacity;

    var target = item.parent.typename === 'CompoundPathItem' ? item.parent : item;
    line.move(target, ElementPlacement.PLACEBEFORE);

    if (CFG.REMOVE_SOURCE) item.remove();

    return { line: line, reason: null };
  } catch (err) {
    return { line: null, reason: 'error' };
  }
}

/**
 * Check that all four path segments are straight lines.
 * A segment is curved when a control handle bulges away from the infinite
 * line through the segment significantly
 * @param {PathItem} path - Source path item
 * @returns {Object} {passed: boolean, reason: string|null}
 */
function hasStraightSegments(path) {
  try {
    // Largest side of the shape, used as the scale for the relative limit
    var bounds = path.geometricBounds; // [left, top, right, bottom]
    var maxDimension = Math.max(
      Math.abs(bounds[2] - bounds[0]),
      Math.abs(bounds[1] - bounds[3])
    );

    for (var i = 0; i < 4; i++) {
      var p0 = path.pathPoints[i];
      var p1 = path.pathPoints[(i + 1) % 4];

      var anchor0 = { x: p0.anchor[0], y: p0.anchor[1] };
      var anchor1 = { x: p1.anchor[0], y: p1.anchor[1] };
      var rightDir = { x: p0.rightDirection[0], y: p0.rightDirection[1] };
      var leftDir = { x: p1.leftDirection[0], y: p1.leftDirection[1] };

      // Main segment vector
      var segment = subPoints(anchor1, anchor0);
      var segLen = vectorLength(segment);

      if (segLen < CFG.MIN_SIDE_LENGTH) {
        return { passed: false, reason: 'curved' };
      }

      // Outgoing handle (p0.rightDirection)
      var rightHandle = subPoints(rightDir, anchor0);
      if (isDeviationSignificant(segment, rightHandle, maxDimension)) {
        return { passed: false, reason: 'curved' };
      }

      // Incoming handle (p1.leftDirection)
      var leftHandle = subPoints(leftDir, anchor1);
      if (isDeviationSignificant(segment, leftHandle, maxDimension)) {
        return { passed: false, reason: 'curved' };
      }
    }

    return { passed: true, reason: null };
  } catch (err) {
    return { passed: false, reason: 'error' };
  }
}

/**
 * Decide whether a handle deviates from its segment line significantly
 * @param {Object} segment - Segment vector {x, y}
 * @param {Object} handle - Handle offset vector from a segment endpoint {x, y}
 * @param {number} maxDimension - Largest side of the shape (pt)
 * @returns {boolean} true when the deviation makes the segment curved
 */
function isDeviationSignificant(segment, handle, maxDimension) {
  var deviation = perpOffset(segment, handle);
  return deviation > CFG.MAX_HANDLE_DEV &&
         deviation > maxDimension * CFG.MAX_HANDLE_RATIO;
}

/**
 * Perpendicular distance of a handle vector from the line through a segment
 * @param {Object} segment - Segment vector {x, y}
 * @param {Object} handle - Handle offset vector from a segment endpoint {x, y}
 * @returns {number} Perpendicular deviation in points
 */
function perpOffset(segment, handle) {
  var segLen = vectorLength(segment);
  if (segLen === 0) return Infinity;
  return Math.abs(segment.x * handle.y - segment.y * handle.x) / segLen;
}

/**
 * Analyze anchor points given in path order and decides whether they
 * form a rectangle (any rotation allowed). The shape is a rectangle when:
 * - opposite sides are parallel (normalized cross product ~ 0);
 * - adjacent sides are perpendicular (normalized dot product ~ 0);
 * - all angles are within tolerance from CONFIG.
 * @param {Array} pts - Anchor points {x, y} in path order
 * @returns {Object|null} {lineStart, lineEnd, strokeWidth} or null
 */
function getRectangleData(pts) {
  if (pts === null || pts.length !== 4) {
    return { error: 'not 4 points' };
  }

  var sides = [
    subPoints(pts[1], pts[0]), // side 0
    subPoints(pts[2], pts[1]), // side 1
    subPoints(pts[3], pts[2]), // side 2
    subPoints(pts[0], pts[3])  // side 3
  ];

  var lengths = [];
  for (var i = 0; i < 4; i++) {
    lengths[i] = vectorLength(sides[i]);
    if (lengths[i] < CFG.MIN_SIDE_LENGTH) {
      return { error: 'too small' };
    }
  }

  var sinTol = Math.sin(degToRad(CFG.ANGLE_TOLERANCE));

  // Opposite sides must be parallel
  if (normCross(sides[0], sides[2]) > sinTol) return { error: 'not parallel' };
  if (normCross(sides[1], sides[3]) > sinTol) return { error: 'not parallel' };

  // Adjacent sides must be perpendicular
  if (normDot(sides[0], sides[1]) > sinTol) return { error: 'not perpendicular' };
  if (normDot(sides[1], sides[2]) > sinTol) return { error: 'not perpendicular' };

  // Square decision: adjacent sides of (almost) equal length
  var maxSide = Math.max(lengths[0], lengths[1]);
  var isSquare = Math.abs(lengths[0] - lengths[1]) < maxSide * CFG.SQUARE_TOLERANCE;

  var alongFirstSide;
  if (isSquare) {
    alongFirstSide = Math.abs(sides[0].x) >= Math.abs(sides[0].y);
  } else {
    alongFirstSide = lengths[0] > lengths[1];
  }

  if (alongFirstSide) {
    return {
      lineStart: midPoint(pts[3], pts[0]),
      lineEnd: midPoint(pts[1], pts[2]),
      strokeWidth: lengths[1]
    };
  }

  return {
    lineStart: midPoint(pts[0], pts[1]),
    lineEnd: midPoint(pts[2], pts[3]),
    strokeWidth: lengths[0]
  };
}

/**
 * Extract the anchors of a path item
 * @param {PathItem} pathItem - Source path item
 * @returns {Array|null} Array of four {x, y} points, or null on any failure
 */
function getAnchors(pathItem) {
  try {
    if (pathItem.pathPoints.length !== 4) return null;
    var pts = [];
    for (var i = 0; i < 4; i++) {
      var anchor = pathItem.pathPoints[i].anchor;
      pts.push( { x: anchor[0], y: anchor[1]} );
    }
    return pts;
  } catch (err) {
    return null;
  }
}

/**
 * Subtract point b from point a (tail of side b, head at a)
 * @param {Object} a - Point {x, y}
 * @param {Object} b - Point {x, y}.
 * @returns {Object} Vector from b to a as {x, y}
 */
function subPoints(a, b) {
  return { x: a.x - b.x, y: a.y - b.y };
}

/**
 * Return the Euclidean length of a vector
 * @param {Object} v - Vector {x, y}
 * @returns {number} Length
 */
function vectorLength(v) {
  return Math.sqrt(v.x * v.x + v.y * v.y);
}

/**
 * Convert degrees to radians
 * @param {Number} deg - Angle in degrees
 * @returns {Number} Angle in radians
 */
function degToRad(deg) {
  return deg * Math.PI / 180;
}

/**
 * Absolute value of the normalized cross product. Equals the sine of the
 * angle between the vectors; ~0 means the vectors are parallel
 * @param {Object} a - Vector {x, y}
 * @param {Object} b - Vector {x, y}
 * @returns {number} Sine of the angle between a and b
 */
function normCross(a, b) {
  var la = vectorLength(a), lb = vectorLength(b);
  if (la === 0 || lb === 0) return 0;
  return Math.abs(a.x * b.y - a.y * b.x) / (la * lb);
}

/**
 * Absolute value of the normalized dot product. Equals 1 for parallel
 * vectors and ~0 for perpendicular ones
 * @param {Object} a - Vector {x, y}
 * @param {Object} b - Vector {x, y}
 * @returns {number} Cosine of the angle between a and b
 */
function normDot(a, b) {
  var la = vectorLength(a), lb = vectorLength(b);
  if (la === 0 || lb === 0) return 0;
  return Math.abs(a.x * b.x + a.y * b.y) / (la * lb);
}

/**
 * Return the midpoint between two points
 * @param {Object} a - Point {x, y}
 * @param {Object} b - Point {x, y}
 * @returns {Object} Midpoint as {x, y}
 */
function midPoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Return the distance between two points
 * @param {Object} a - Point {x, y}
 * @param {Object} b - Point {x, y}
 * @returns {Number} Distance
 */
function distance(a, b) {
  return vectorLength(subPoints(a, b));
}

/**
 * Build a stroke color for the new line based on the source rectangle
 * @param {PathItem} item - Source rectangle
 * @returns {Color} Color for the new line's stroke
 */
function getLineColor(item) {
  try {
    if (item.filled && item.fillColor.typename !== 'NoColor') {
      return item.fillColor;
    }
    if (item.stroked || item.strokeColor.typename !== 'NoColor') {
      return item.strokeColor;
    }
  } catch (err) {}
  return setDefaultColor();
}

/**
 * Returns solid black in the color space of the active document
 * @returns {Color} Default color object
 */
function setDefaultColor() {
  var color;
  if (app.activeDocument.documentColorSpace == DocumentColorSpace.RGB) {
    color = new RGBColor();
    color.red = 0;
    color.green = 0;
    color.blue = 0;
  } else {
    color = new CMYKColor();
    color.cyan = 0;
    color.magenta = 0;
    color.yellow = 0;
    color.black = 100;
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

// Run script
try {
  main();
} catch (err) {}