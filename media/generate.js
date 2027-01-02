// https://learn.microsoft.com/en-us/typography/opentype/spec/otff

const align4 = (x)=>(x+3) & ~3;
const fl2 = (x)=>Math.floor(Math.log2(x));

function getChecksum(view, offset, length) {
  let sum = 0;
  let padded = align4(length);

  for (let i = 0; i < padded; i += 4) {
    let word = 0;
    if (i < length) word |= view.getUint8(offset+i) << 24;
    if (i+1 < length) word |= view.getUint8(offset+i+1) << 16;
    if (i+2 < length) word |= view.getUint8(offset+i+2) << 8;
    if (i+3 < length) word |= view.getUint8(offset+i+3);
    sum = (sum + (word >>> 0)) >>> 0;
  }

  return sum >>> 0;
}

const VariationSelector = (point)=>(point>=0xFE00&&point<=0xFE0F)||(point>=0xE0100&&point<=0xE01EF)||(point>=0x180B&&point<=0x180D);
export function classifyChar(char) {
  char = Array.from(char);
  if (char.length===1) return char[0].codePointAt(0)<=0xFFFF ? 4 : 12;
  if (char.length===2 && VariationSelector(char[1].codePointAt(0))) return 14;
  return null;
}

// Tables
let shareddata;
const tableGen = {
  'OS/2': (view, offset, settings)=>{
    view.setUint16(offset, 5, false); // version
    view.setInt16(offset+2, Math.ceil(shareddata.widthSum/shareddata.widthCount), false); // xAvgCharWidth
    view.setUint16(offset+4, settings.weight, false); // usWeightClass
    view.setUint16(offset+6, settings.width, false); // usWidthClass
    view.setUint16(offset+8, 0, false); // fsType (Sharing is caring)
    view.setInt16(offset+10, settings.subXSize, false); // ySubscriptXSize
    view.setInt16(offset+12, settings.subYSize, false); // ySubscriptYSize
    view.setInt16(offset+14, settings.subXOff, false); // ySubscriptXOffset
    view.setInt16(offset+16, settings.subYOff, false); // ySubscriptYOffset
    view.setInt16(offset+18, settings.supXSize, false); // ySuperscriptXSize
    view.setInt16(offset+20, settings.supYSize, false); // ySuperscriptYSize
    view.setInt16(offset+22, settings.supXOff, false); // ySuperscriptXOffset
    view.setInt16(offset+24, settings.supYOff, false); // ySuperscriptYOffset
    view.setInt16(offset+26, settings.strikeThickness, false); // yStrikeoutSize
    view.setInt16(offset+28, settings.strikePosition, false); // yStrikeoutPosition
    view.setInt16(offset+30, 0, false); // sFamilyClass
    // TODO: panose
    view.setUint8(offset+32, 0, false); // bFamilyType
    view.setUint8(offset+33, 0, false); // bSerifStyle
    view.setUint8(offset+34, 0, false); // bWeight
    view.setUint8(offset+35, 0, false); // bProportion
    view.setUint8(offset+36, 0, false); // bContrast
    view.setUint8(offset+37, 0, false); // bStrokeVariation
    view.setUint8(offset+38, 0, false); // bArmStyle
    view.setUint8(offset+39, 0, false); // bLetterform
    view.setUint8(offset+40, 0, false); // bMidline
    view.setUint8(offset+41, 0, false); // bXHeight
    // TODO: ulUnicodeRange (not needed for now)
    view.setUint32(offset+42, 0, false);
    view.setUint32(offset+46, 0, false);
    view.setUint32(offset+50, 0, false);
    view.setUint32(offset+54, 0, false);
    // achVendID
    view.setUint8(offset+58, settings.tag.codePointAt(0));
    view.setUint8(offset+59, settings.tag.codePointAt(1));
    view.setUint8(offset+60, settings.tag.codePointAt(2));
    view.setUint8(offset+61, settings.tag.codePointAt(3));
    view.setUint16(offset+62, (settings.italic?1:0)+(settings.underline?2:0)+(settings.outline?8:0)+(settings.weight>650?32:0)+(settings.width===5&&Math.round(settings.weight/100)===4&&!settings.italic&&!settings.underline&&!settings.outline?64:0)+128, false); // fsSelection
    view.setUint16(offset+64, Math.min(shareddata.firstchar, 0xFFFF), false); // usFirstCharIndex
    view.setUint16(offset+66, Math.min(shareddata.lastchar, 0xFFFF), false); // usLastCharIndex
    view.setInt16(offset+68, settings.ascender, false); // sTypoAscender
    view.setInt16(offset+70, settings.descender, false); // sTypoDescender
    view.setInt16(offset+72, settings.linegap, false); // sTypoLineGap
    view.setUint16(offset+74, shareddata.maxY, false); // usWinAscent
    view.setUint16(offset+76, Math.abs(shareddata.minY), false); // usWinDescent
    view.setUint32(offset+78, 0, false); // TODO: ulCodePageRange1 (0 is acceptable for now)
    view.setUint32(offset+82, 0, false); // TODO: ulCodePageRange2
    view.setInt16(offset+86, 0, false); // TODO: sxHeight
    view.setInt16(offset+88, 0, false); // TODO: sCapHeight
    view.setUint16(offset+90, 0, false); // usDefaultChar
    view.setUint16(offset+92, 0x20, false); // usBreakChar
    view.setUint16(offset+94, shareddata.maxContext, false); // usMaxContext
    view.setUint16(offset+96, 0, false); // usLowerOpticalPointSize
    view.setUint16(offset+98, 0xFFFF, false); // usUpperOpticalPointSize
    offset += 100;
    return offset;
  },
  cmap: (view, offset, _, glyphs)=>{
    let subtable4glyphs = glyphs.filter(gl=>classifyChar(gl.char)===4);
    let subtable12glyphs = glyphs.filter(gl=>classifyChar(gl.char)===12);
    let subtable14glyphs = glyphs.filter(gl=>classifyChar(gl.char)===14);

    let tableStart = offset;
    view.setUint16(offset, 0, false); // version
    view.setUint16(offset+2, (subtable4glyphs.length>0?1:0)+(subtable12glyphs.length>0?1:0)+(subtable14glyphs.length>0?1:0), false); // numTables
    offset += 4;

    let subtableIdxStart = offset;
    let subtable = (encoding)=>{
      view.setUint16(offset, 0, false); // platformID
      view.setUint16(offset+2, encoding, false); // encodingID
      view.setUint32(offset+4, 0, false); // subtableOffset (Temp)
      offset += 8;
    };
    if (subtable4glyphs.length>0) subtable(3);
    if (subtable12glyphs.length>0) subtable(4);
    if (subtable14glyphs.length>0) subtable(5);

    if (subtable4glyphs.length>0) {
      view.setUint32(subtableIdxStart+4, offset-tableStart, false);
      let subtableStart = offset;
      view.setUint16(offset, 4, false); // format
      view.setUint16(offset+2, 0, false); // length (Temp)
      view.setUint16(offset+4, 0, false); // language
      offset += 6;
      let segCount = subtable4glyphs.length+1; // Optimize segments if you want, but im not doing that
      // TODO: I need to order glyphs anyways so optimizing ^ is a maybe
      let entrySelector = fl2(segCount);
      let searchRange = (1<<entrySelector)*2;
      view.setUint16(offset, segCount*2, false); // segCountX2
      view.setUint16(offset+2, searchRange, false); // searchRange
      view.setUint16(offset+4, entrySelector, false); // entrySelector
      view.setUint16(offset+6, segCount*2-searchRange, false); // rangeShift
      offset += 8;
      for (let i=0; i<segCount-1; i++) {
        view.setUint16(offset, subtable4glyphs[i].char.codePointAt(0), false); // endCode
        offset += 2;
      }
      view.setUint16(offset, 0xFFFF, false);
      offset += 2;
      view.setUint16(offset, 0, false); // reserved
      offset += 2;
      for (let i=0; i<segCount-1; i++) {
        view.setUint16(offset, subtable4glyphs[i].char.codePointAt(0), false); // startCode
        offset += 2;
      }
      view.setUint16(offset, 0xFFFF, false);
      offset += 2;
      for (let i=0; i<segCount-1; i++) {
        view.setInt16(offset, (glyphs.findIndex(gl=>gl.char===subtable4glyphs[i].char)-subtable4glyphs[i].char.codePointAt(0)), false); // idDelta
        offset += 2;
      }
      view.setUint16(offset, 1, false);
      offset += 2;
      for (let i=0; i<segCount; i++) {
        view.setUint16(offset, 0, false); // idRangeOffset
        offset += 2;
      }
      view.setUint16(subtableStart+2, offset-subtableStart, false); // length
    }
    // TODO: Subtables 12/14 gen

    return offset;
  },
  glyf: (view, offset, _, glyphs)=>{
    shareddata.glyfStart = offset;
    for (let i=0; i<glyphs.length; i++) {
      shareddata.glyphStarts.push(offset);
      let countourEnds = shareddata.bound[i].countourEnds;
      view.setInt16(offset, countourEnds.length, false); // numberOfContours
      view.setInt16(offset+2, 0, false); // xMin
      view.setInt16(offset+4, shareddata.bound[i].minY, false); // yMin
      view.setInt16(offset+6, shareddata.bound[i].maxX, false); // xMax
      view.setInt16(offset+8, shareddata.bound[i].maxY, false); // yMax
      offset += 10;
      for (let j=0; j<countourEnds.length; j++) {
        view.setUint16(offset, countourEnds[j], false);
        offset += 2;
      }
      view.setUint16(offset, 0, false); // instructionLength (hinting quite hard)
      offset += 2;
      for (let j=0; j<glyphs[i].glyf.length; j++) {
        view.setUint8(offset, glyphs[i].glyf[j].onCurve?1:0);
        offset++;
      }
      let previous = 0;
      for (let j=0; j<glyphs[i].glyf.length; j++) {
        view.setInt16(offset, glyphs[i].glyf[j].x-previous, false);
        previous = glyphs[i].glyf[j].x;
        offset += 2;
      }
      previous = 0;
      for (let j=0; j<glyphs[i].glyf.length; j++) {
        view.setInt16(offset, glyphs[i].glyf[j].y-previous, false);
        previous = glyphs[i].glyf[j].y;
        offset += 2;
      }
    }
    shareddata.glyphStarts.push(offset);
    return offset;
  },
  head: (view, offset, settings)=>{
    shareddata.headStart = offset;
    view.setUint16(offset, 1, false); // majorVersion
    view.setUint16(offset+2, 0, false); // minorVersion
    let version = parseFloat((settings.version||'Version 1.0').split(' ').slice(-1)[0])||1;
    view.setInt32(offset+4, Math.round(version * 65536), false); // fontRevision
    view.setUint32(offset+8, 0, false); // checksumAdjustment (temp)
    view.setUint32(offset+12, 0x5F0F3CF5, false); // magicNumber
    view.setUint16(offset+16, 3, false); // flags
    view.setUint16(offset+18, settings.upe, false); // unitsPerEm
    view.setBigInt64(offset+20, BigInt(Math.floor(Date.now()/1000))+2082844800n, false); // created
    view.setBigInt64(offset+28, BigInt(Math.floor(Date.now()/1000))+2082844800n, false); // modified
    view.setInt16(offset+36, shareddata.minX, false); // xMin
    view.setInt16(offset+38, shareddata.minY, false); // yMin
    view.setInt16(offset+40, shareddata.maxX, false); // xMax
    view.setInt16(offset+42, shareddata.maxY, false); // yMax
    view.setUint16(offset+44, (settings.weight>650?1:0)+(settings.italic?2:0)+(settings.underline?4:0)+(settings.outline?8:0)+(settings.shadow?16:0)+(settings.width<4?32:0)+(settings.width>6?64:0), false); // macStyle
    view.setUint16(offset+46, 0, false); // TODO: lowestRecPPEM
    view.setInt16(offset+48, 2, false); // fontDirectionHint
    view.setInt16(offset+50, 1, false); // indexToLocFormat
    view.setInt16(offset+52, 0, false); // glyphDataFormat
    offset += 54;
/*uint16	lowestRecPPEM	Smallest readable size in pixels.*/
    return offset;
  },
  hhea: (view, offset, settings, glyphs)=>{
    view.setUint16(offset, 1, false); // majorVersion
    view.setUint16(offset+2, 0, false); // minorVersion
    view.setInt16(offset+4, settings.ascender, false); // ascender
    view.setInt16(offset+6, settings.descender, false); // descender
    view.setInt16(offset+8, settings.linegap, false); // lineGap
    view.setUint16(offset+10, shareddata.maxAdvance, false); // advanceWidthMax
    view.setInt16(offset+12, 0, false); // minLeftSideBearing
    view.setInt16(offset+14, shareddata.minRightBearing, false); // minRightSideBearing (aw-xMax)
    view.setInt16(offset+16, shareddata.maxWidth, false); // xMaxExtent
    view.setInt16(offset+18, 0, false); // TODO: caretSlopeRise
    view.setInt16(offset+20, 1, false); // TODO: caretSlopeRun
    view.setInt16(offset+22, 0, false); // TODO: caretOffset
    view.setBigInt64(offset+24, 0n, false); // Reserved
    view.setInt16(offset+32, 0, false); // metricDataFormatun
    view.setUint16(offset+34, glyphs.length, false); // numberOfHMetrics
    offset += 36;
/*
int16	caretSlopeRise	Used to calculate the slope of the cursor (rise/run); 1 for vertical.
int16	caretSlopeRun	0 for vertical.
int16	caretOffset	The amount by which a slanted highlight on a glyph needs to be shifted to produce the best appearance. Set to 0 for non-slanted fonts*/
    return offset;
  },
  hmtx: (view, offset, _, glyphs)=>{
    for (let i=0; i<glyphs.length; i++) {
      view.setUint16(offset, glyphs[i].advance, false); // advanceWidth
      view.setInt16(offset+2, 0, false); // lsb
      offset += 4;
    }
    return offset;
  },
  loca: (view, offset)=>{
    for (let i=0; i<shareddata.glyphStarts.length; i++) {
      view.setUint32(offset, shareddata.glyphStarts[i]-shareddata.glyfStart, false);
      offset += 4;
    }
    return offset;
  },
  maxp: (view, offset, _, glyphs)=>{
    view.setUint32(offset, 0x10000, false); // version
    let maxPoints = 0;
    let maxContours = 0;
    glyphs.forEach(gl=>{
      if (gl.glyf.length>maxPoints) maxPoints = gl.glyf.length;
      let countours = 0;
      gl.glyf.forEach(pt=>{
        if (pt.countourEnd) countours++;
      });
      if (countours>maxContours) maxContours = countours;
    });
    view.setUint16(offset+4, glyphs.length, false); // numGlyphs
    view.setUint16(offset+6, maxPoints, false); // maxPoints
    view.setUint16(offset+8, maxContours, false); // maxContours
    view.setUint16(offset+10, 0, false); // maxCompositePoints
    view.setUint16(offset+12, 0, false); // maxCompositeContours
    view.setUint16(offset+14, 1, false); // maxZones
    view.setUint16(offset+16, 0, false); // maxTwilightPoints
    view.setUint16(offset+18, 0, false); // maxStorage
    view.setUint16(offset+20, 0, false); // maxFunctionDefs
    view.setUint16(offset+22, 0, false); // maxInstructionDefs
    view.setUint16(offset+24, 0, false); // maxStackElements
    view.setUint16(offset+26, 0, false); // maxSizeOfInstructions
    view.setUint16(offset+28, 0, false); // maxComponentElements
    view.setUint16(offset+30, 0, false); // maxComponentDepth
    offset += 32;
    return offset;
  },
  name: (view, offset, settings)=>{
    let tableStart = offset;
    view.setUint16(offset, 0, false); // version
    let count = (settings.family.length>0)+(settings.subfamily.length>0)+(settings.family.length>0&&settings.subfamily.length>0)+(settings.version.length>0)+(settings.copyright.length>0)+(settings.designer.length>0)+(settings.desc.length>0)+(settings.license.length>0)+(settings.sample.length>0);
    view.setUint16(offset+2, count*2, false); // count
    view.setUint16(offset+4, 0, false); // storageOffset (temp)
    offset += 6;
    let recordStarts = offset;
    let putPlat = (id, str)=>{
      // Unicode
      view.setUint16(offset, 0, false); // platformID
      view.setUint16(offset+2, 4, false); // encodingID
      view.setUint16(offset+4, 0, false); // languageID
      view.setUint16(offset+6, id, false); // nameID
      view.setUint16(offset+8, str.length*2, false); // length
      view.setUint16(offset+10, 0, false); // stringOffset (temp)
      offset += 12;
      // Windows (imagine if microslop supported their own standard correctly)
      view.setUint16(offset, 3, false); // platformID
      view.setUint16(offset+2, 10, false); // encodingID
      view.setUint16(offset+4, 0x409, false); // languageID
      view.setUint16(offset+6, id, false); // nameID
      view.setUint16(offset+8, str.length*2, false); // length
      view.setUint16(offset+10, 0, false); // stringOffset (temp)
      offset += 12;
    };
    if (settings.family.length>0) putPlat(1, settings.family);
    if (settings.subfamily.length>0) putPlat(2, settings.subfamily);
    if (settings.family.length>0&&settings.subfamily.length>0) putPlat(4, settings.family+' '+settings.subfamily);
    if (settings.version.length>0) putPlat(5, settings.version);
    if (settings.copyright.length>0) putPlat(0, settings.copyright);
    if (settings.designer.length>0) putPlat(9, settings.designer);
    if (settings.desc.length>0) putPlat(10, settings.desc);
    if (settings.license.length>0) putPlat(13, settings.license);
    if (settings.sample.length>0) putPlat(19, settings.sample);
    view.setUint16(tableStart+4, offset-tableStart, false);
    let storageStart = offset;
    let writeString = (str)=>{
      view.setUint16(recordStarts+10, offset-storageStart, false);
      view.setUint16(recordStarts+22, offset-storageStart, false);
      recordStarts += 24;
      for (let i = 0; i < str.length; i++) {
        view.setUint16(offset, str.charCodeAt(i), false);
        offset += 2;
      }
    };
    if (settings.family.length>0) writeString(settings.family);
    if (settings.subfamily.length>0) writeString(settings.subfamily);
    if (settings.family.length>0&&settings.subfamily.length>0) writeString(settings.family+' '+settings.subfamily);
    if (settings.version.length>0) writeString(settings.version);
    if (settings.copyright.length>0) writeString(settings.copyright);
    if (settings.designer.length>0) writeString(settings.designer);
    if (settings.desc.length>0) writeString(settings.desc);
    if (settings.license.length>0) writeString(settings.license);
    if (settings.sample.length>0) writeString(settings.sample);
    return offset;
  },
  post: (view, offset, settings, glyphs)=>{
    view.setUint32(offset, settings.glyphNames?0x20000:0x30000, false); // version
    view.setInt32(offset+4, Math.round(settings.italicAngle * 65536), false); // italicAngle
    view.setInt16(offset+8, settings.underlinePosition, false); // underlinePosition
    view.setInt16(offset+10, settings.underlineThickness, false); // underlineThickness
    view.setUint32(offset+12, settings.monospaced?1:0, false); // isFixedPitch
    view.setUint32(offset+16, 0, false); // minMemType42
    view.setUint32(offset+20, 0, false); // maxMemType42
    view.setUint32(offset+24, 0, false); // minMemType1
    view.setUint32(offset+28, 0, false); // maxMemType1
    offset += 32;
    if (!settings.glyphNames) return offset;

    view.setUint16(offset, glyphs.length, false); // numGlyphs
    offset += 2;
    for (let i=0; i<glyphs.length; i++) {
      view.setUint16(offset, 258+i, false); // glyphNameIndex
      offset += 2;
    }
    // stringData
    for (let i=0; i<glyphs.length; i++) {
      view.setUint8(offset, glyphs[i].name.length, false);
      offset += 1;
      glyphs[i].name.split('').forEach(ch=>{
        view.setUint8(offset, ch.codePointAt(0), false);
        offset += 1;
      });
    }
    return offset;
  },

  GSUB: (view, offset, settings, glyphs, substitutions)=>{
    let gsubstart = offset;
    view.setUint16(offset, 1, false); // majorVersion
    view.setUint16(offset+2, 0, false); // minorVersion
    view.setUint16(offset+4, 10, false); // scriptListOffset
    view.setUint16(offset+6, 0, false); // featureListOffset (temp)
    view.setUint16(offset+8, 0, false); // lookupListOffset (temp)
    offset += 10;

    // Script list
    view.setUint16(offset, 1, false); // scriptCount
    view.setUint8(offset+2, 'D'.codePointAt(0), false);
    view.setUint8(offset+3, 'F'.codePointAt(0), false);
    view.setUint8(offset+4, 'L'.codePointAt(0), false);
    view.setUint8(offset+5, 'T'.codePointAt(0), false);
    view.setUint16(offset+6, 8, false); // scriptOffset
    offset += 8;
    view.setUint16(offset, 4, false); // defaultLangSysOffset
    view.setUint16(offset+2, 0, false); // langSysCount
    offset += 4;
    view.setUint16(offset, 0, false); // lookupOrderOffset
    view.setUint16(offset+2, 0xFFFF, false); // requiredFeatureIndex
    let features = Array.from(new Set(substitutions.map(sub=>sub.feature)));
    view.setUint16(offset+4, features.length, false); // featureIndexCount
    offset += 6;
    for (let i=0; i<features.length; i++) {
      view.setUint16(offset, i, false); // featureIndices
      offset += 2;
    }

    // Feature list
    view.setUint16(gsubstart+6, offset-gsubstart, false); // featureListOffset
    let fliststart = offset;
    view.setUint16(offset, features.length, false); // featureCount
    offset += 2;
    for (let i=0; i<features.length; i++) {
      view.setUint8(offset, features[i].codePointAt(0), false);
      view.setUint8(offset+1, features[i].codePointAt(1), false);
      view.setUint8(offset+2, features[i].codePointAt(2), false);
      view.setUint8(offset+3, features[i].codePointAt(3), false);
      view.setUint16(offset+4, 0, false); // featureOffset (temp)
      offset += 6;
    }
    for (let i=0; i<features.length; i++) {
      view.setUint16(fliststart+i*6+6, offset-fliststart, false);
      view.setUint16(offset, 0, false); // featureParamsOffset
      view.setUint16(offset+2, 1, false); // lookupIndexCount
      view.setUint16(offset+4, i, false); // lookupListIndices
      offset += 6;
    }

    // Lookup list
    let lookstart = offset;
    let sb = [];
    for (let i=0; i<features.length; i++) {
      let subs = substitutions.filter(sub=>sub.feature===features[i]);
      view.setUint16(offset, subs.length, false); // lookupCount
      offset += 2;
      for (let j=0; j<subs.length; j++) {
        let k = structuredClone(subs[j]);
        k.lookup = offset;
        sb.push(k);
        view.setUint16(offset, 0, false); // lookupOffsets (temp)
        offset += 2;
      }
      offset += 6;
    }
    for (let i=0; i<sb.length; i++) {
      view.setUint16(sb[i].lookup, offset-lookstart, false);
      sb[i].lookup = offset
      view.setUint16(offset, sb[i].type, false); // lookupType
      view.setUint16(offset+2, 0, false); // lookupFlag
      view.setUint16(offset+4, 1, false); // subTableCount
      view.setUint16(offset+6, 0, false); // subtableOffsets (temp)
      offset += 8;
    }
    // TODO: Subtables
    return offset;
  }
};

export function generate(type, settings, glyphs, substitutions) {
  const buffer = new ArrayBuffer(8192);
  const view = new DataView(buffer);
  let offset = 0;

  let tables = ['OS/2', 'cmap', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'name', 'post'];
  if (substitutions.length) tables.unshift('GSUB');

  if (type==='woff'||type==='woff2') {
    view.setUint32(offset, type==='woff'?0x774F4646:0x774F4632, false); // signature
    view.setUint32(offset+4, 0x00010000, false); // flavor (TrueType outlines)
    view.setUint32(offset+8, 0, false); // length (temp)
    view.setUint16(offset+12, tables.length, false); // numTables
    view.setUint16(offset+14, 0, false); // reserved
    view.setUint32(offset+16, 0, false); // totalSfntSize (temp)
    offset += 20;
    if (type==='woff2') {
      view.setUint32(offset, 0, false); // totalCompressedSize (temp)
      offset += 4;
    }
    let version = parseFloat((settings.version||'Version 1.0').split(' ').slice(-1)[0])||1;
    view.setUint32(offset, Math.round(version*65536), false); // version
    view.setUint32(offset+4, 0, false); // metaOffset
    view.setUint32(offset+8, 0, false); // metaLength
    view.setUint32(offset+12, 0, false); // metaOrigLength
    view.setUint32(offset+16, 0, false); // privOffset
    view.setUint32(offset+20, 0, false); // privLength
    offset += 24;
/*UInt32	length	Total size of the WOFF file.
UInt32	totalSfntSize	Total size needed for the uncompressed font data, including the sfnt header,
directory, and font tables (including padding).
UInt32	totalCompressedSize	Total length of the compressed data block.*/
  } else {
    view.setUint32(offset, 0x00010000, false); // sfntVersion (TrueType outlines)
    view.setUint16(offset+4, tables.length, false); // numTables
    offset += 6;
  }

  let entrySelector = fl2(tables.length);
  let searchRange = (1<<entrySelector)*16;
  let rangeShift = tables.length*16-searchRange;

  view.setUint16(offset, searchRange, false); // searchRange
  view.setUint16(offset+2, entrySelector, false); // entrySelector
  view.setUint16(offset+4, rangeShift, false); // rangeShift
  offset += 12;

  // Data & Precompute
  shareddata = {
    headStart: 0,
    bound: [],
    minX: 0, maxX: 0, minY: 0, maxY: 0,
    maxAdvance: 0, minRightBearing: 0,
    glyfStart: 0, glyphStarts: [],
    maxWidth: 0, widthSum: 0, widthCount: 0,
    firstchar: 0xFFFF, lastchar: 0, maxContext: 1
  };
  settings.tag ??= 'FSH ';

  for (let i=0; i<glyphs.length; i++) {
    let minX = glyphs[i].glyf[0]?.x||0;
    let minY = glyphs[i].glyf[0]?.y||0;
    let maxX = glyphs[i].glyf[0]?.x||0;
    let maxY = glyphs[i].glyf[0]?.y||0;
    let countourEnds = [];
    glyphs[i].glyf.forEach((pt,idx)=>{
      if (pt.x<minX) minX = pt.x;
      if (pt.x>maxX) maxX = pt.x;
      if (pt.y<minY) minY = pt.y;
      if (pt.y>maxY) maxY = pt.y;
      if (pt.countourEnd) countourEnds.push(idx);
    });
    if (minX!==0) {
      glyphs[i].glyf = glyphs[i].glyf.map(pt=>{
        pt.x -= minX;
        return pt;
      });
      maxX -= minX;
    }
    shareddata.bound.push({ minY, maxX, maxY, countourEnds });
    if (minY<shareddata.minY) shareddata.minY = minY;
    if (maxX>shareddata.maxX) shareddata.maxX = maxX;
    if (maxY>shareddata.maxY) shareddata.maxY = maxY;
    if (maxX>0) {
      shareddata.widthSum += maxX;
      shareddata.widthCount++;
      if (maxX>shareddata.maxWidth) shareddata.maxWidth = maxX;
    }
    if (glyphs[i].advance>shareddata.maxAdvance) shareddata.maxAdvance = glyphs[i].advance;
    if (glyphs[i].advance-maxX<shareddata.minRightBearing) shareddata.minRightBearing = glyphs[i].advance-maxX;
    if (glyphs[i].char.length<1) continue;
    if (glyphs[i].char.length>shareddata.maxContext) shareddata.maxContext = glyphs[i].char.length;
    let code = glyphs[i].char.codePointAt(0);
    if (code>shareddata.lastchar) shareddata.lastchar = code;
    if (code<shareddata.firstchar) shareddata.firstchar = code;
  }

  // Tables
  const directoryStart = offset;
  for (let i=0; i<tables.length; i++) {
    for (let j=0; j<4; j++) view.setUint8(offset+j, tables[i].codePointAt(j));
    offset += 4;

    // Temp data
    view.setUint32(offset, 0, false);
    view.setUint32(offset+4, 0, false);
    view.setUint32(offset+8, 0, false);
    offset += 12;
  }

  for (let i=0; i<tables.length; i++) {
    offset = align4(offset);
    let start = offset;
    offset = tableGen[tables[i]](view, offset, settings, glyphs, substitutions);
    let headoffset = directoryStart+(16*i);
    view.setUint32(headoffset+12, offset-start, false);
    view.setUint32(headoffset+8, start, false);
    view.setUint32(headoffset+4, getChecksum(view, start, offset-start), false);
  }

  // File checksum
  offset = align4(offset);
  view.setUint32(shareddata.headStart+8, (0xB1B0AFBA - getChecksum(view, 0, offset))>>>0, false);

  return buffer.slice(0, offset);
}