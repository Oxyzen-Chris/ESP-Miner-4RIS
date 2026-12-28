/*******************************************************************************
 * Size: 16 px
 * Bpp: 1
 * Opts: --bpp 1 --size 16 --font main\http_server\axe-os\src\assets\fonts\UnifrakturCook-Bold.ttf -r 0x20-0x7e --format lvgl --lv-include lvgl.h --no-compress --no-prefilter -o main\images\fonts\ui_font_Gothic16.c
 ******************************************************************************/

#ifdef LV_LVGL_H_INCLUDE_SIMPLE
#include "lvgl.h"
#else
#include "lvgl.h"
#endif

#ifndef UI_FONT_GOTHIC16
#define UI_FONT_GOTHIC16 1
#endif

#if UI_FONT_GOTHIC16

/*-----------------
 *    BITMAPS
 *----------------*/

/*Store the image of the glyphs*/
static LV_ATTRIBUTE_LARGE_CONST const uint8_t glyph_bitmap[] = {
    /* U+0020 " " */
    0x0,

    /* U+0021 "!" */
    0x2, 0xee, 0x66, 0x66, 0x64, 0x6, 0x60,

    /* U+0022 "\"" */
    0x3, 0xd4, 0xaa, 0x10,

    /* U+0023 "#" */
    0x28, 0x50, 0xa7, 0xf2, 0x85, 0x3f, 0x24, 0x48,
    0xa0,

    /* U+0024 "$" */
    0x10, 0x71, 0xf3, 0x76, 0xe, 0xe, 0xe, 0xe,
    0xd, 0x9b, 0xe3, 0x82, 0x0,

    /* U+0025 "%" */
    0x0, 0x82, 0x10, 0x71, 0xb, 0xa0, 0x9a, 0xc9,
    0xde, 0xde, 0x77, 0xa7, 0x2b, 0x31, 0x33, 0x11,
    0xe2, 0xc, 0x0, 0x0,

    /* U+0026 "&" */
    0x10, 0x3c, 0x6c, 0x6c, 0x6c, 0x38, 0x70, 0xfa,
    0xde, 0xce, 0xff, 0x7b,

    /* U+0027 "'" */
    0x75, 0x80,

    /* U+0028 "(" */
    0x12, 0x6e, 0xcc, 0xcc, 0xcc, 0xcc, 0xc4, 0x66,

    /* U+0029 ")" */
    0x3, 0x9c, 0x71, 0x8c, 0x63, 0x18, 0xc6, 0x21,
    0x8, 0x84, 0x40,

    /* U+002A "*" */
    0x0, 0x8, 0x1c, 0x3a, 0x6e, 0xf7, 0x7b, 0x3c,
    0x1c, 0x8, 0x10,

    /* U+002B "+" */
    0x0, 0x1, 0x0, 0xc0, 0x30, 0x3f, 0xdf, 0xe7,
    0xf8, 0x34, 0xe, 0x3, 0x0, 0x80,

    /* U+002C "," */
    0x4, 0x67, 0x66, 0x48, 0x80,

    /* U+002D "-" */
    0x44, 0xf9, 0xe0, 0x0,

    /* U+002E "." */
    0x6f, 0x60,

    /* U+002F "/" */
    0x0, 0x20, 0x8, 0x1, 0x0, 0x40, 0x10, 0x4,
    0x1, 0x80, 0xe0, 0x78, 0xe, 0x3, 0x80, 0x60,
    0x0, 0x0,

    /* U+0030 "0" */
    0x18, 0x3c, 0x7e, 0x4e, 0xc7, 0xc7, 0xe3, 0xe3,
    0x72, 0x7e, 0x3c, 0x18,

    /* U+0031 "1" */
    0x9, 0xfe, 0x31, 0x8c, 0x63, 0x18, 0xce, 0xc0,

    /* U+0032 "2" */
    0x0, 0x79, 0xf3, 0x7f, 0x6e, 0xc9, 0x4, 0x18,
    0x24, 0xff, 0xf0,

    /* U+0033 "3" */
    0x20, 0x3f, 0x7e, 0x44, 0xc, 0x1e, 0xf, 0x7,
    0x63, 0xe3, 0x76, 0x38,

    /* U+0034 "4" */
    0x1c, 0x18, 0x1c, 0x34, 0x2c, 0x6c, 0x4c, 0x7f,
    0xff, 0xc, 0x1c, 0x1c,

    /* U+0035 "5" */
    0x3c, 0x78, 0x83, 0xc7, 0xcf, 0xc3, 0xc3, 0x87,
    0xcb, 0xe3, 0x80,

    /* U+0036 "6" */
    0x0, 0x30, 0x83, 0x4, 0x9b, 0xbf, 0xe7, 0xc7,
    0xcd, 0x93, 0xc3, 0x0,

    /* U+0037 "7" */
    0xff, 0xfa, 0x10, 0x40, 0x83, 0x6, 0x18, 0x30,
    0x61, 0xc0,

    /* U+0038 "8" */
    0x18, 0x79, 0x3f, 0x27, 0x87, 0x1f, 0x27, 0xe6,
    0xe8, 0xe0, 0x80,

    /* U+0039 "9" */
    0x18, 0xf9, 0x36, 0x7c, 0x7c, 0xdf, 0x9a, 0x4,
    0x18, 0x61, 0x80,

    /* U+003A ":" */
    0x6, 0xf6, 0x0, 0x6f, 0x60,

    /* U+003B ";" */
    0x27, 0x72, 0x2, 0x66, 0x62, 0x20,

    /* U+003C "<" */
    0xc, 0x63, 0x18, 0x60, 0xc1, 0x83, 0x0,

    /* U+003D "=" */
    0x3d, 0xe0, 0x1c, 0x60,

    /* U+003E ">" */
    0x41, 0x83, 0x6, 0xc, 0xe7, 0x38, 0x40,

    /* U+003F "?" */
    0x6e, 0x62, 0x22, 0x44, 0xe4, 0x6, 0x60,

    /* U+0040 "@" */
    0x1e, 0x10, 0x93, 0x36, 0x9a, 0x4d, 0x66, 0xd5,
    0xc, 0x42, 0x1e, 0x0,

    /* U+0041 "A" */
    0x1e, 0x7, 0xf3, 0x1f, 0x8c, 0x63, 0x8c, 0x7f,
    0x8f, 0xf1, 0xc6, 0x38, 0xc6, 0x18, 0xc3, 0x98,
    0x26, 0x0, 0x80, 0x20, 0x0,

    /* U+0042 "B" */
    0x0, 0x3, 0xc1, 0xf9, 0xce, 0x37, 0xf, 0xe3,
    0x1c, 0xc3, 0x30, 0xcc, 0x27, 0xd8, 0xf8, 0xc,
    0x0,

    /* U+0043 "C" */
    0x2, 0x7, 0x8f, 0xdd, 0xac, 0xc6, 0x63, 0x31,
    0xd8, 0xf0, 0x3c, 0xf, 0xc3, 0xc0, 0x60,

    /* U+0044 "D" */
    0x0, 0x1f, 0xf, 0xf0, 0x3c, 0x73, 0x8c, 0x73,
    0xc, 0xc3, 0x30, 0xdc, 0x27, 0xf0, 0xf8, 0x4,
    0x0,

    /* U+0045 "E" */
    0x2, 0x7, 0xc7, 0xed, 0x8c, 0xfe, 0x7f, 0x31,
    0xd8, 0x7c, 0x3c, 0xf, 0xc3, 0xe0, 0x60,

    /* U+0046 "F" */
    0x8, 0x1e, 0x3e, 0x60, 0x60, 0x7e, 0x3e, 0x30,
    0x18, 0x18, 0x1c, 0x4e, 0xec, 0xf8, 0x78, 0x30,

    /* U+0047 "G" */
    0xc, 0x3, 0xf0, 0xef, 0x2c, 0x8d, 0xf9, 0xb7,
    0xb6, 0x3f, 0x86, 0x70, 0xcf, 0x10, 0xfc, 0xf,
    0x0,

    /* U+0048 "H" */
    0x0, 0x7, 0xc7, 0xe1, 0x80, 0x66, 0x1f, 0xc6,
    0x79, 0x8e, 0x61, 0x98, 0x67, 0x99, 0xe4, 0x13,
    0x0, 0x80, 0xc0, 0x30,

    /* U+0049 "I" */
    0x7f, 0x3f, 0x80, 0xc0, 0xe0, 0x70, 0x18, 0xd,
    0x6, 0x63, 0x79, 0x1f, 0x3, 0x0,

    /* U+004A "J" */
    0x0, 0x1f, 0x9f, 0xcc, 0x69, 0x30, 0xf8, 0xfc,
    0x6, 0x7, 0x3, 0x1, 0x80, 0x80, 0xc0, 0x40,
    0x40, 0xc0, 0x40, 0x0,

    /* U+004B "K" */
    0xf9, 0x3c, 0xcf, 0x38, 0xdf, 0x39, 0xcd, 0xc3,
    0xf0, 0xcc, 0x33, 0x98, 0xe7, 0x9f, 0xc6, 0x10,
    0x0,

    /* U+004C "L" */
    0x1, 0x87, 0x8f, 0x8c, 0xc6, 0x63, 0xb0, 0xd8,
    0x78, 0x38, 0x18, 0x1f, 0x1f, 0xf0, 0x70,

    /* U+004D "M" */
    0x10, 0x3, 0x33, 0xbb, 0xff, 0xe6, 0x6f, 0x31,
    0x39, 0x99, 0xcc, 0xc6, 0x66, 0x23, 0x33, 0x19,
    0xbf, 0xee, 0xe6, 0x61, 0x1, 0x0,

    /* U+004E "N" */
    0x36, 0x73, 0xfb, 0xfe, 0x27, 0x33, 0x98, 0xcc,
    0x66, 0x23, 0x39, 0xbe, 0xe6, 0x20,

    /* U+004F "O" */
    0x0, 0x0, 0x74, 0x7, 0xf0, 0x6f, 0xc6, 0x6f,
    0x73, 0x3b, 0x99, 0xdc, 0xc6, 0x67, 0x33, 0xb1,
    0xf, 0x18, 0x7f, 0x80, 0xf0, 0x0,

    /* U+0050 "P" */
    0x63, 0x1d, 0xe3, 0xf8, 0xcf, 0x31, 0xcc, 0x73,
    0xc, 0xc3, 0x30, 0x9f, 0x23, 0xf0, 0xfc, 0x30,
    0xc, 0x2, 0x1, 0x0,

    /* U+0051 "Q" */
    0x0, 0x0, 0x0, 0xe8, 0x0, 0x1f, 0xc0, 0x3,
    0x7e, 0x0, 0x66, 0xf0, 0xe, 0x67, 0x0, 0xe6,
    0x70, 0xe, 0x63, 0x0, 0x67, 0x30, 0x7, 0x62,
    0x0, 0x3c, 0x40, 0x3, 0xfe, 0x0, 0xf, 0xe0,
    0x0, 0x7, 0x80, 0x0, 0x1c, 0x0, 0x0, 0x7f,

    /* U+0052 "R" */
    0x26, 0x1f, 0xe1, 0xcf, 0x18, 0x83, 0x60, 0x6e,
    0x8, 0xc1, 0x1c, 0x43, 0x8c, 0x3b, 0xe7, 0x18,
    0x40,

    /* U+0053 "S" */
    0x1e, 0x3, 0xf4, 0xff, 0xa0, 0xe4, 0x78, 0xcf,
    0x9f, 0x9b, 0xe1, 0x70, 0x2f, 0x4, 0xff, 0xf,
    0xc0, 0x70,

    /* U+0054 "T" */
    0x3f, 0xc7, 0xf9, 0x3a, 0xf, 0x3, 0x60, 0xec,
    0x1d, 0x83, 0xb0, 0x76, 0x7, 0x80, 0xe0, 0x8f,
    0xe0, 0x0,

    /* U+0055 "U" */
    0x60, 0x30, 0x6c, 0x3b, 0xc6, 0xf9, 0x9c, 0x63,
    0x18, 0xc6, 0x21, 0x9c, 0xef, 0xdd, 0xee, 0x10,
    0x80,

    /* U+0056 "V" */
    0x20, 0x18, 0xcf, 0x71, 0xfe, 0x33, 0x8c, 0x63,
    0x18, 0xc6, 0x31, 0x8c, 0x43, 0xe1, 0xf8, 0x4,
    0x0,

    /* U+0057 "W" */
    0x20, 0x3, 0x31, 0x3b, 0x9d, 0xff, 0xef, 0x37,
    0xb9, 0x9d, 0xcc, 0xee, 0x63, 0x33, 0x19, 0x18,
    0x98, 0xe8, 0xff, 0xc7, 0x9c, 0x0,

    /* U+0058 "X" */
    0x31, 0xdc, 0xf3, 0xc8, 0xf0, 0x1c, 0x7, 0x81,
    0xe0, 0x9c, 0x27, 0x18, 0xe6, 0x3f, 0x86, 0x1,
    0x0,

    /* U+0059 "Y" */
    0x30, 0x18, 0x66, 0x39, 0xe6, 0x79, 0x8e, 0x61,
    0x98, 0x66, 0x11, 0x8c, 0xe7, 0xfc, 0xf6, 0x8,
    0x80, 0x20, 0x9, 0xfc, 0xff, 0x7, 0x80,

    /* U+005A "Z" */
    0x7f, 0x3f, 0xbf, 0x80, 0x80, 0xe0, 0xf8, 0x3c,
    0x1f, 0x1f, 0x98, 0xd8, 0x78, 0x3c, 0x16, 0x13,
    0xd9, 0xf0, 0x0, 0x0,

    /* U+005B "[" */
    0xfb, 0x6d, 0xb6, 0xdb, 0x6e,

    /* U+005C "\\" */
    0x81, 0x4, 0x18, 0x20, 0x81, 0x4, 0x10, 0x20,
    0x82, 0x4,

    /* U+005D "]" */
    0xed, 0xb6, 0xdb, 0x6d, 0xbe,

    /* U+005E "^" */
    0x27, 0x90,

    /* U+005F "_" */
    0xff, 0xc0,

    /* U+0060 "`" */
    0xd4,

    /* U+0061 "a" */
    0x30, 0xfb, 0x76, 0x6c, 0xd9, 0xb3, 0x7e, 0x40,

    /* U+0062 "b" */
    0x31, 0xc1, 0x83, 0x7, 0x8f, 0x9b, 0x33, 0x66,
    0xc9, 0xe1, 0xc0,

    /* U+0063 "c" */
    0x31, 0xf4, 0xb0, 0xc3, 0x87, 0x9c, 0x0,

    /* U+0064 "d" */
    0x21, 0xc3, 0x86, 0x7b, 0x7c, 0xf3, 0xcf, 0xe7,
    0x0,

    /* U+0065 "e" */
    0x73, 0xed, 0xb4, 0xd3, 0x8f, 0x8c,

    /* U+0066 "f" */
    0x3d, 0xee, 0x1c, 0x71, 0x86, 0x18, 0x61, 0x86,
    0x10, 0x41, 0x8, 0x0,

    /* U+0067 "g" */
    0x18, 0x3f, 0x66, 0x66, 0x66, 0x66, 0x7e, 0x77,
    0x22, 0x3a, 0x7c, 0x0,

    /* U+0068 "h" */
    0x0, 0xc1, 0x83, 0x6, 0x8f, 0x9f, 0x37, 0x66,
    0xcd, 0xdb, 0xb2, 0x41, 0x82, 0xc,

    /* U+0069 "i" */
    0x66, 0x6, 0x66, 0x66, 0x66, 0x60,

    /* U+006A "j" */
    0x66, 0x6, 0x66, 0x66, 0x66, 0x64, 0x44, 0x80,

    /* U+006B "k" */
    0x1, 0xa7, 0x9a, 0x71, 0xe7, 0x98, 0x61, 0x87,
    0x1c, 0x20,

    /* U+006C "l" */
    0x6, 0x66, 0x66, 0x66, 0x66, 0x77, 0x20,

    /* U+006D "m" */
    0x41, 0xf, 0xf9, 0xb7, 0x36, 0x66, 0xcc, 0xd9,
    0x9b, 0xb3, 0x66, 0x0, 0x0,

    /* U+006E "n" */
    0x40, 0xf9, 0xb3, 0x66, 0xcd, 0x9b, 0x36, 0x0,

    /* U+006F "o" */
    0x18, 0xf9, 0xb3, 0x36, 0x6c, 0x9e, 0x1c,

    /* U+0070 "p" */
    0x79, 0xf9, 0xbb, 0x36, 0x6c, 0xbf, 0x3c, 0x60,
    0xc1, 0x84, 0x0,

    /* U+0071 "q" */
    0x30, 0xfb, 0x76, 0x6c, 0xd9, 0xb3, 0x7e, 0x4c,
    0x18, 0x38, 0x60,

    /* U+0072 "r" */
    0x4b, 0xf6, 0xd9, 0x61, 0x87, 0x1c, 0x0,

    /* U+0073 "s" */
    0x3e, 0xfb, 0x27, 0xe6, 0x48, 0xbe, 0x8,

    /* U+0074 "t" */
    0x22, 0x6f, 0xf6, 0x66, 0x6f, 0x72,

    /* U+0075 "u" */
    0x0, 0x66, 0x66, 0x66, 0x66, 0x66, 0x66, 0x7e,
    0x66,

    /* U+0076 "v" */
    0x59, 0xf9, 0xb3, 0x36, 0x6c, 0x9e, 0x1c,

    /* U+0077 "w" */
    0x7b, 0x1f, 0xe6, 0xd9, 0xb2, 0x6c, 0xdb, 0x27,
    0xf0, 0xdc,

    /* U+0078 "x" */
    0x4f, 0xf3, 0xc, 0x59, 0x6c, 0xe2,

    /* U+0079 "y" */
    0x0, 0xcd, 0x9b, 0x36, 0x6c, 0x99, 0x34, 0x38,
    0x20, 0xc7, 0x4, 0x0,

    /* U+007A "z" */
    0x7b, 0xc1, 0xe, 0x3c, 0xf4, 0xe3, 0x8a, 0x6f,
    0x0,

    /* U+007B "{" */
    0x3b, 0x18, 0xc6, 0x33, 0xc, 0x63, 0x18, 0xc6,
    0x1c,

    /* U+007C "|" */
    0xff, 0xf8,

    /* U+007D "}" */
    0x61, 0x8c, 0x63, 0x18, 0x66, 0x31, 0x8c, 0x63,
    0x30,

    /* U+007E "~" */
    0x69, 0x80
};


/*---------------------
 *  GLYPH DESCRIPTION
 *--------------------*/

static const lv_font_fmt_txt_glyph_dsc_t glyph_dsc[] = {
    {.bitmap_index = 0, .adv_w = 0, .box_w = 0, .box_h = 0, .ofs_x = 0, .ofs_y = 0} /* id = 0 reserved */,
    {.bitmap_index = 0, .adv_w = 63, .box_w = 1, .box_h = 1, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 1, .adv_w = 57, .box_w = 4, .box_h = 14, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 8, .adv_w = 73, .box_w = 5, .box_h = 6, .ofs_x = 0, .ofs_y = 7},
    {.bitmap_index = 12, .adv_w = 138, .box_w = 7, .box_h = 10, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 21, .adv_w = 116, .box_w = 7, .box_h = 14, .ofs_x = 0, .ofs_y = -1},
    {.bitmap_index = 34, .adv_w = 198, .box_w = 12, .box_h = 13, .ofs_x = 1, .ofs_y = -1},
    {.bitmap_index = 54, .adv_w = 133, .box_w = 8, .box_h = 12, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 66, .adv_w = 43, .box_w = 2, .box_h = 6, .ofs_x = 0, .ofs_y = 8},
    {.bitmap_index = 68, .adv_w = 70, .box_w = 4, .box_h = 16, .ofs_x = 1, .ofs_y = -2},
    {.bitmap_index = 76, .adv_w = 76, .box_w = 5, .box_h = 17, .ofs_x = 0, .ofs_y = -3},
    {.bitmap_index = 87, .adv_w = 137, .box_w = 8, .box_h = 11, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 98, .adv_w = 159, .box_w = 10, .box_h = 11, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 112, .adv_w = 63, .box_w = 4, .box_h = 9, .ofs_x = 0, .ofs_y = -4},
    {.bitmap_index = 117, .adv_w = 106, .box_w = 7, .box_h = 4, .ofs_x = 0, .ofs_y = 3},
    {.bitmap_index = 121, .adv_w = 63, .box_w = 4, .box_h = 4, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 123, .adv_w = 175, .box_w = 11, .box_h = 13, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 141, .adv_w = 129, .box_w = 8, .box_h = 12, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 153, .adv_w = 92, .box_w = 5, .box_h = 12, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 161, .adv_w = 137, .box_w = 7, .box_h = 12, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 172, .adv_w = 128, .box_w = 8, .box_h = 12, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 184, .adv_w = 123, .box_w = 8, .box_h = 12, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 196, .adv_w = 123, .box_w = 7, .box_h = 12, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 207, .adv_w = 119, .box_w = 7, .box_h = 13, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 219, .adv_w = 123, .box_w = 7, .box_h = 11, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 229, .adv_w = 120, .box_w = 7, .box_h = 12, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 240, .adv_w = 118, .box_w = 7, .box_h = 12, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 251, .adv_w = 63, .box_w = 4, .box_h = 10, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 256, .adv_w = 64, .box_w = 4, .box_h = 12, .ofs_x = 0, .ofs_y = -3},
    {.bitmap_index = 262, .adv_w = 102, .box_w = 6, .box_h = 9, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 269, .adv_w = 98, .box_w = 6, .box_h = 5, .ofs_x = 0, .ofs_y = 3},
    {.bitmap_index = 273, .adv_w = 102, .box_w = 6, .box_h = 9, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 280, .adv_w = 68, .box_w = 4, .box_h = 14, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 287, .adv_w = 163, .box_w = 9, .box_h = 10, .ofs_x = 1, .ofs_y = -1},
    {.bitmap_index = 299, .adv_w = 176, .box_w = 11, .box_h = 15, .ofs_x = 0, .ofs_y = -3},
    {.bitmap_index = 320, .adv_w = 181, .box_w = 10, .box_h = 13, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 337, .adv_w = 135, .box_w = 9, .box_h = 13, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 352, .adv_w = 162, .box_w = 10, .box_h = 13, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 369, .adv_w = 152, .box_w = 9, .box_h = 13, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 384, .adv_w = 128, .box_w = 8, .box_h = 16, .ofs_x = 0, .ofs_y = -3},
    {.bitmap_index = 400, .adv_w = 184, .box_w = 11, .box_h = 12, .ofs_x = 1, .ofs_y = 1},
    {.bitmap_index = 417, .adv_w = 154, .box_w = 10, .box_h = 16, .ofs_x = 0, .ofs_y = -3},
    {.bitmap_index = 437, .adv_w = 133, .box_w = 9, .box_h = 12, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 451, .adv_w = 140, .box_w = 9, .box_h = 17, .ofs_x = 0, .ofs_y = -4},
    {.bitmap_index = 471, .adv_w = 181, .box_w = 10, .box_h = 13, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 488, .adv_w = 146, .box_w = 9, .box_h = 13, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 503, .adv_w = 236, .box_w = 13, .box_h = 13, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 525, .adv_w = 172, .box_w = 9, .box_h = 12, .ofs_x = 1, .ofs_y = 1},
    {.bitmap_index = 539, .adv_w = 203, .box_w = 13, .box_h = 13, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 561, .adv_w = 162, .box_w = 10, .box_h = 16, .ofs_x = 0, .ofs_y = -3},
    {.bitmap_index = 581, .adv_w = 202, .box_w = 20, .box_h = 16, .ofs_x = 0, .ofs_y = -3},
    {.bitmap_index = 621, .adv_w = 180, .box_w = 11, .box_h = 12, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 638, .adv_w = 184, .box_w = 11, .box_h = 13, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 656, .adv_w = 158, .box_w = 11, .box_h = 13, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 674, .adv_w = 176, .box_w = 10, .box_h = 13, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 691, .adv_w = 154, .box_w = 10, .box_h = 13, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 708, .adv_w = 225, .box_w = 13, .box_h = 13, .ofs_x = 0, .ofs_y = 1},
    {.bitmap_index = 730, .adv_w = 173, .box_w = 10, .box_h = 13, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 747, .adv_w = 168, .box_w = 10, .box_h = 18, .ofs_x = 0, .ofs_y = -4},
    {.bitmap_index = 770, .adv_w = 152, .box_w = 9, .box_h = 17, .ofs_x = 1, .ofs_y = -4},
    {.bitmap_index = 790, .adv_w = 60, .box_w = 3, .box_h = 13, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 795, .adv_w = 99, .box_w = 6, .box_h = 13, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 805, .adv_w = 63, .box_w = 3, .box_h = 13, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 810, .adv_w = 75, .box_w = 4, .box_h = 3, .ofs_x = 0, .ofs_y = 10},
    {.bitmap_index = 812, .adv_w = 151, .box_w = 10, .box_h = 1, .ofs_x = 0, .ofs_y = -3},
    {.bitmap_index = 814, .adv_w = 65, .box_w = 2, .box_h = 3, .ofs_x = 2, .ofs_y = 11},
    {.bitmap_index = 815, .adv_w = 115, .box_w = 7, .box_h = 9, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 823, .adv_w = 110, .box_w = 7, .box_h = 12, .ofs_x = 0, .ofs_y = 1},
    {.bitmap_index = 834, .adv_w = 98, .box_w = 6, .box_h = 9, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 841, .adv_w = 105, .box_w = 6, .box_h = 12, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 850, .adv_w = 99, .box_w = 6, .box_h = 8, .ofs_x = 1, .ofs_y = 1},
    {.bitmap_index = 856, .adv_w = 69, .box_w = 6, .box_h = 15, .ofs_x = 0, .ofs_y = -3},
    {.bitmap_index = 868, .adv_w = 121, .box_w = 8, .box_h = 12, .ofs_x = 0, .ofs_y = -3},
    {.bitmap_index = 880, .adv_w = 112, .box_w = 7, .box_h = 16, .ofs_x = 0, .ofs_y = -3},
    {.bitmap_index = 894, .adv_w = 59, .box_w = 4, .box_h = 12, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 900, .adv_w = 60, .box_w = 4, .box_h = 15, .ofs_x = 0, .ofs_y = -3},
    {.bitmap_index = 908, .adv_w = 89, .box_w = 6, .box_h = 13, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 918, .adv_w = 70, .box_w = 4, .box_h = 13, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 925, .adv_w = 169, .box_w = 11, .box_h = 9, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 938, .adv_w = 116, .box_w = 7, .box_h = 9, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 946, .adv_w = 108, .box_w = 7, .box_h = 8, .ofs_x = 0, .ofs_y = 1},
    {.bitmap_index = 953, .adv_w = 118, .box_w = 7, .box_h = 12, .ofs_x = 0, .ofs_y = -3},
    {.bitmap_index = 964, .adv_w = 110, .box_w = 7, .box_h = 12, .ofs_x = 1, .ofs_y = -3},
    {.bitmap_index = 975, .adv_w = 101, .box_w = 6, .box_h = 9, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 982, .adv_w = 112, .box_w = 7, .box_h = 8, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 989, .adv_w = 73, .box_w = 4, .box_h = 12, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 995, .adv_w = 122, .box_w = 8, .box_h = 9, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 1004, .adv_w = 117, .box_w = 7, .box_h = 8, .ofs_x = 0, .ofs_y = 1},
    {.bitmap_index = 1011, .adv_w = 161, .box_w = 10, .box_h = 8, .ofs_x = 0, .ofs_y = 1},
    {.bitmap_index = 1021, .adv_w = 105, .box_w = 6, .box_h = 8, .ofs_x = 0, .ofs_y = 0},
    {.bitmap_index = 1027, .adv_w = 122, .box_w = 7, .box_h = 13, .ofs_x = 0, .ofs_y = -4},
    {.bitmap_index = 1039, .adv_w = 97, .box_w = 6, .box_h = 11, .ofs_x = 1, .ofs_y = -2},
    {.bitmap_index = 1048, .adv_w = 69, .box_w = 5, .box_h = 14, .ofs_x = 0, .ofs_y = -1},
    {.bitmap_index = 1057, .adv_w = 30, .box_w = 1, .box_h = 13, .ofs_x = 1, .ofs_y = 0},
    {.bitmap_index = 1059, .adv_w = 75, .box_w = 5, .box_h = 14, .ofs_x = 0, .ofs_y = -1},
    {.bitmap_index = 1068, .adv_w = 79, .box_w = 5, .box_h = 2, .ofs_x = 0, .ofs_y = 6}
};

/*---------------------
 *  CHARACTER MAPPING
 *--------------------*/



/*Collect the unicode lists and glyph_id offsets*/
static const lv_font_fmt_txt_cmap_t cmaps[] =
{
    {
        .range_start = 32, .range_length = 95, .glyph_id_start = 1,
        .unicode_list = NULL, .glyph_id_ofs_list = NULL, .list_length = 0, .type = LV_FONT_FMT_TXT_CMAP_FORMAT0_TINY
    }
};

/*-----------------
 *    KERNING
 *----------------*/


/*Pair left and right glyphs for kerning*/
static const uint8_t kern_pair_glyph_ids[] =
{
    35, 54,
    41, 34,
    41, 35,
    42, 43,
    46, 35,
    47, 34,
    47, 52,
    48, 34,
    48, 51,
    48, 54,
    50, 51,
    51, 40,
    51, 52,
    56, 57,
    58, 59,
    68, 73,
    68, 76,
    70, 71,
    71, 85,
    76, 80,
    76, 85,
    77, 71,
    85, 85,
    85, 91
};

/* Kerning between the respective left and right glyphs
 * 4.4 format which needs to scaled with `kern_scale`*/
static const int8_t kern_pair_values[] =
{
    -20, -25, -15, -10, -10, -15, -10, -15,
    -20, -22, -15, -17, -10, -30, -10, -37,
    -40, -7, -15, -15, -5, -12, -12, -22
};

/*Collect the kern pair's data in one place*/
static const lv_font_fmt_txt_kern_pair_t kern_pairs =
{
    .glyph_ids = kern_pair_glyph_ids,
    .values = kern_pair_values,
    .pair_cnt = 24,
    .glyph_ids_size = 0
};

/*--------------------
 *  ALL CUSTOM DATA
 *--------------------*/

#if LVGL_VERSION_MAJOR == 8
/*Store all the custom data of the font*/
static  lv_font_fmt_txt_glyph_cache_t cache;
#endif

#if LVGL_VERSION_MAJOR >= 8
static const lv_font_fmt_txt_dsc_t font_dsc = {
#else
static lv_font_fmt_txt_dsc_t font_dsc = {
#endif
    .glyph_bitmap = glyph_bitmap,
    .glyph_dsc = glyph_dsc,
    .cmaps = cmaps,
    .kern_dsc = &kern_pairs,
    .kern_scale = 16,
    .cmap_num = 1,
    .bpp = 1,
    .kern_classes = 0,
    .bitmap_format = 0,
#if LVGL_VERSION_MAJOR == 8
    .cache = &cache
#endif
};



/*-----------------
 *  PUBLIC FONT
 *----------------*/

/*Initialize a public general font descriptor*/
#if LVGL_VERSION_MAJOR >= 8
const lv_font_t ui_font_Gothic16 = {
#else
lv_font_t ui_font_Gothic16 = {
#endif
    .get_glyph_dsc = lv_font_get_glyph_dsc_fmt_txt,    /*Function pointer to get glyph's data*/
    .get_glyph_bitmap = lv_font_get_bitmap_fmt_txt,    /*Function pointer to get glyph's bitmap*/
    .line_height = 18,          /*The maximum line height required by the font*/
    .base_line = 4,             /*Baseline measured from the bottom of the line*/
#if !(LVGL_VERSION_MAJOR == 6 && LVGL_VERSION_MINOR == 0)
    .subpx = LV_FONT_SUBPX_NONE,
#endif
#if LV_VERSION_CHECK(7, 4, 0) || LVGL_VERSION_MAJOR >= 8
    .underline_position = 0,
    .underline_thickness = 0,
#endif
    .dsc = &font_dsc,          /*The custom font data. Will be accessed by `get_glyph_bitmap/dsc` */
#if LV_VERSION_CHECK(8, 2, 0) || LVGL_VERSION_MAJOR >= 9
    .fallback = NULL,
#endif
    .user_data = NULL,
};



#endif /*#if UI_FONT_GOTHIC16*/

