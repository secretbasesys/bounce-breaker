"""바운스 브레이커 — 코드로 그리는 16비트 픽셀 아트 생성기.

이미지 생성 크레딧이 없어, 팔레트/외곽선/셰이딩 규칙을 고정한 픽셀 렌더러로
영웅·몬스터·보스·구슬/유물 아이콘·배경을 그린다. 1x 픽셀 캔버스에 그린 뒤
NEAREST 로 확대해 진짜 도트 질감을 유지한다.
"""
import math, os, sys, random
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "assets")
RAW = os.path.join(ROOT, "assets_raw")
os.makedirs(OUT, exist_ok=True)
os.makedirs(RAW, exist_ok=True)

# ---------------------------------------------------------------- palette
INK = (36, 26, 51, 255)
INK2 = (58, 42, 78, 255)
CREAM = (247, 237, 216, 255)
GOLD = (255, 207, 77, 255)
GOLD_D = (200, 138, 34, 255)
SKIN = (255, 217, 176, 255)
SKIN_D = (214, 158, 120, 255)
WHITE = (255, 250, 240, 255)


def C(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


class Spr:
    def __init__(self, w, h, bg=None):
        self.w, self.h = w, h
        self.img = Image.new("RGBA", (w, h), bg or (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.img)

    # -- basics ---------------------------------------------------------
    def px(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.img.putpixel((int(x), int(y)), c)

    def rect(self, x0, y0, x1, y1, c):
        self.d.rectangle([x0, y0, x1, y1], fill=c)

    def ellipse(self, cx, cy, rx, ry, c):
        self.d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=c)

    def poly(self, pts, c):
        self.d.polygon(pts, fill=c)

    def line(self, x0, y0, x1, y1, c, w=1):
        self.d.line([x0, y0, x1, y1], fill=c, width=w)

    def dotline(self, x0, y0, x1, y1, c, step=3):
        n = max(abs(x1 - x0), abs(y1 - y0))
        for i in range(0, n, step * 2):
            t = i / max(1, n)
            self.px(round(x0 + (x1 - x0) * t), round(y0 + (y1 - y0) * t), c)

    # -- shading helpers -------------------------------------------------
    def oellipse(self, cx, cy, rx, ry, base, light=None, dark=None, oc=INK):
        """outlined ellipse with top-left highlight and bottom shade"""
        self.ellipse(cx, cy, rx, ry, oc)
        self.ellipse(cx, cy, rx - 1, ry - 1, base)
        if light:
            self.ellipse(cx - max(1, rx // 4), cy - max(1, ry // 4), max(1, rx // 2), max(1, ry // 2), light)
            self.ellipse(cx + 1, cy + 1, max(1, rx // 2), max(1, ry // 2), base)
        if dark:
            self.d.arc([cx - rx + 1, cy - ry + 1, cx + rx - 1, cy + ry - 1], 20, 160, fill=dark, width=2)

    def orext(self, x0, y0, x1, y1, base, light=None, dark=None, oc=INK):
        self.rect(x0 - 1, y0 - 1, x1 + 1, y1 + 1, oc)
        self.rect(x0, y0, x1, y1, base)
        if light:
            self.rect(x0, y0, x1 - max(1, (x1 - x0) // 3), y0 + max(1, (y1 - y0) // 3), light)
        if dark:
            self.rect(x0 + max(1, (x1 - x0) // 3), y1 - max(1, (y1 - y0) // 4), x1, y1, dark)

    def outline(self, c=INK):
        """add 4-neighbour outline around the whole opaque silhouette"""
        a = self.img.getchannel("A").load()
        add = []
        for y in range(self.h):
            for x in range(self.w):
                if a[x, y] > 40:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < self.w and 0 <= ny < self.h and a[nx, ny] > 40:
                        add.append((x, y))
                        break
        for x, y in add:
            self.img.putpixel((x, y), c)

    def dither(self, x0, y0, x1, y1, c, density=2, seed=1):
        rnd = random.Random(seed)
        for y in range(y0, y1):
            for x in range(x0, x1):
                if (x + y) % density == 0 and rnd.random() < 0.55:
                    if 0 <= x < self.w and 0 <= y < self.h and self.img.getpixel((x, y))[3] > 0:
                        self.img.putpixel((x, y), c)

    def save(self, name, scale=4, raw=False, q=92):
        big = self.img.resize((self.w * scale, self.h * scale), Image.NEAREST)
        p = os.path.join(OUT, name + ".webp")
        big.save(p, "WEBP", quality=q, method=6, lossless=True)
        if raw:
            self.img.save(os.path.join(RAW, name + ".png"))
        return p


# ---------------------------------------------------------------- heroes
def hero_lumi(s):
    """연금술사 루미 — 청록 후드, 보라 로브, 초록 물약"""
    k = C("1b1330"); robe = C("6a4bd8"); robe_l = C("9b7bf5"); robe_d = C("42308f")
    hood = C("2fbfae"); hood_l = C("6ff0dc"); hood_d = C("177a72")
    hair = C("8a5a3c"); skin = SKIN; skin_d = SKIN_D
    belt = C("8a5a2b"); gold = GOLD
    # back cape
    s.poly([(12, 26), (31, 26), (36, 50), (8, 50)], hood_d)
    s.poly([(13, 27), (30, 27), (34, 48), (10, 48)], C("1f9a90"))
    # legs / boots
    s.rect(15, 44, 20, 53, robe_d); s.rect(24, 44, 29, 53, robe_d)
    s.orext(14, 49, 20, 54, C("6d4227"), C("96603a"), C("4a2c1b"))
    s.orext(24, 49, 30, 54, C("6d4227"), C("96603a"), C("4a2c1b"))
    # torso robe
    s.poly([(14, 24), (29, 24), (33, 46), (10, 46)], k)
    s.poly([(15, 25), (28, 25), (31, 44), (12, 44)], robe)
    s.poly([(15, 26), (21, 26), (18, 43), (13, 43)], robe_l)
    s.poly([(26, 26), (28, 26), (30, 43), (25, 43)], robe_d)
    # apron
    s.poly([(18, 29), (26, 29), (27, 45), (17, 45)], C("e8dcc0"))
    s.poly([(18, 29), (21, 29), (20, 44), (17, 44)], WHITE)
    # belt
    s.rect(14, 38, 30, 41, belt); s.rect(21, 38, 24, 41, gold)
    # left arm (behind)
    s.orext(10, 27, 15, 39, robe_d, robe, None)
    s.orext(8, 36, 13, 41, skin_d, skin, None)
    # flask in left hand
    s.ellipse(10, 39, 5, 5, k); s.ellipse(10, 39, 4, 4, C("7ee06a")); s.ellipse(8, 37, 2, 2, C("d8ffb0"))
    s.rect(9, 32, 11, 35, k); s.rect(10, 33, 10, 34, C("bff7a8"))
    # right arm
    s.orext(28, 27, 33, 38, robe, robe_l, None)
    s.orext(30, 35, 35, 40, skin, WHITE, None)
    # head
    s.ellipse(22, 15, 10, 10, k)
    s.ellipse(22, 15, 9, 9, hair)
    s.ellipse(23, 17, 7, 7, skin)
    s.ellipse(21, 14, 5, 4, SKIN)
    # hood
    s.poly([(11, 18), (13, 7), (22, 2), (31, 7), (33, 18), (29, 20), (27, 12), (17, 12), (15, 20)], k)
    s.poly([(12, 17), (14, 8), (22, 3), (30, 8), (32, 17), (29, 18), (27, 11), (17, 11), (15, 18)], hood)
    s.poly([(14, 9), (22, 4), (25, 6), (17, 11), (15, 15)], hood_l)
    s.poly([(28, 9), (31, 16), (29, 18), (27, 11)], hood_d)
    # face
    s.rect(19, 16, 20, 18, k); s.rect(25, 16, 26, 18, k)
    s.px(19, 16, WHITE); s.px(25, 16, WHITE)
    s.px(20, 17, C("3a2a5a")); s.px(26, 17, C("3a2a5a"))
    s.rect(22, 20, 23, 20, C("b85f75"))
    s.px(17, 19, C("f0a0a8")); s.px(28, 19, C("f0a0a8"))
    # goggles on hood
    s.rect(17, 9, 20, 11, k); s.rect(18, 9, 19, 10, gold)
    s.rect(23, 9, 26, 11, k); s.rect(24, 9, 25, 10, gold)
    s.rect(21, 9, 22, 10, C("6d4227"))
    # hair fringe
    s.px(17, 13, hair); s.px(18, 12, hair); s.px(27, 12, hair); s.px(28, 13, hair)


def hero_kai(s):
    """화염기사 카이 — 붉은 갑주, 뿔 투구, 화염 대검"""
    k = C("1b1330"); ar = C("e0553f"); ar_l = C("ff8a63"); ar_d = C("a32f2f")
    gold = GOLD; gold_d = GOLD_D; steel = C("cfd6e6"); steel_d = C("8994ad")
    skin = SKIN
    # cape
    s.poly([(8, 25), (17, 24), (14, 50), (5, 46)], C("7d1f2c"))
    s.poly([(9, 26), (15, 25), (13, 47), (7, 44)], C("a82b38"))
    # legs
    s.rect(15, 42, 20, 52, steel_d); s.rect(24, 42, 29, 52, steel_d)
    s.orext(14, 48, 21, 54, C("5d6479"), C("8b93a8"), C("3d4354"))
    s.orext(23, 48, 30, 54, C("5d6479"), C("8b93a8"), C("3d4354"))
    s.rect(15, 44, 20, 46, ar); s.rect(24, 44, 29, 46, ar)
    # big sword behind right
    s.poly([(33, 12), (37, 12), (37, 46), (33, 46)], k)
    s.poly([(34, 13), (36, 13), (36, 45), (34, 45)], steel)
    s.poly([(35, 13), (36, 13), (36, 44), (35, 44)], WHITE)
    s.rect(32, 44, 38, 46, gold_d); s.rect(34, 46, 36, 51, C("6d4227"))
    # flame on blade
    s.poly([(33, 12), (34, 6), (36, 10), (38, 4), (38, 13)], C("ff8a2a"))
    s.poly([(34, 11), (35, 8), (37, 12)], C("ffd76a"))
    # torso armor
    s.poly([(14, 24), (29, 24), (31, 42), (12, 42)], k)
    s.poly([(15, 25), (28, 25), (29, 41), (13, 41)], ar)
    s.poly([(15, 25), (21, 25), (19, 40), (14, 40)], ar_l)
    s.poly([(26, 25), (28, 25), (29, 40), (25, 40)], ar_d)
    s.rect(15, 35, 28, 38, gold_d); s.rect(20, 34, 24, 39, gold)
    # shoulder pauldrons
    s.oellipse(13, 27, 6, 5, ar_d, ar_l, None)
    s.oellipse(30, 27, 6, 5, ar_d, ar_l, None)
    # left arm with shield
    s.orext(8, 29, 13, 40, steel_d, steel, None)
    s.ellipse(9, 38, 7, 8, k); s.ellipse(9, 38, 6, 7, C("3f6fb5")); s.ellipse(9, 38, 3, 4, gold)
    # helm + head
    s.ellipse(22, 15, 10, 10, k)
    s.ellipse(22, 16, 9, 9, ar)
    s.ellipse(22, 18, 7, 6, skin)
    s.rect(15, 12, 29, 16, ar); s.rect(16, 13, 28, 14, ar_l)
    # visor slit / eyes
    s.rect(17, 17, 27, 19, k); s.rect(18, 17, 20, 18, C("ffe9a8")); s.rect(24, 17, 26, 18, C("ffe9a8"))
    s.rect(21, 16, 23, 20, ar_d)
    # horns
    s.poly([(13, 9), (10, 2), (16, 7)], k); s.poly([(14, 9), (12, 4), (16, 8)], gold)
    s.poly([(31, 9), (34, 2), (28, 7)], k); s.poly([(30, 9), (32, 4), (28, 8)], gold)
    # plume
    s.poly([(21, 5), (22, 0), (24, 4), (26, 0), (26, 7)], C("ff6a3a"))
    s.poly([(22, 5), (23, 2), (24, 6)], C("ffd76a"))


def hero_rin(s):
    """번개궁수 린 — 노란 망토, 흰 머리, 전격 화살"""
    k = C("1b1330"); cl = C("f0b62e"); cl_l = C("ffe07a"); cl_d = C("b57c17")
    hair = C("f2f0ff"); hair_d = C("c9c6e0"); green = C("3f9e6a"); green_d = C("256944")
    skin = SKIN; wood = C("8a5a34")
    # cape behind
    s.poly([(9, 24), (18, 23), (16, 49), (7, 45)], k)
    s.poly([(10, 25), (17, 24), (15, 46), (8, 43)], cl_d)
    s.poly([(11, 26), (15, 25), (14, 44), (10, 41)], cl)
    # legs
    s.rect(15, 43, 20, 52, green_d); s.rect(24, 43, 29, 52, green_d)
    s.orext(14, 49, 20, 55, C("5a3a24"), C("8a5f3a"), C("3d2618"))
    s.orext(24, 49, 30, 55, C("5a3a24"), C("8a5f3a"), C("3d2618"))
    # torso tunic
    s.poly([(14, 24), (29, 24), (31, 44), (12, 44)], k)
    s.poly([(15, 25), (28, 25), (29, 43), (13, 43)], green)
    s.poly([(15, 25), (20, 25), (18, 42), (14, 42)], C("62c48a"))
    s.poly([(26, 25), (28, 25), (29, 42), (25, 42)], green_d)
    s.rect(15, 36, 28, 39, C("6d4227"))
    s.rect(20, 36, 23, 39, GOLD)
    # shoulder scarf
    s.poly([(13, 23), (18, 21), (28, 21), (31, 24), (26, 27), (17, 26)], cl)
    s.poly([(14, 23), (18, 22), (20, 25), (16, 25)], cl_l)
    # quiver behind left
    s.poly([(6, 22), (10, 19), (14, 40), (10, 42)], k)
    s.poly([(7, 22), (9, 20), (13, 39), (10, 40)], wood)
    s.line(8, 19, 11, 15, CREAM); s.line(10, 19, 13, 15, CREAM)
    s.px(7, 17, C("5fb8ff"))
    # left arm (bow arm)
    s.orext(28, 27, 33, 36, green, C("62c48a"), None)
    s.orext(31, 33, 36, 37, skin, WHITE, None)
    # bow
    s.line(37, 10, 42, 26, k, 2); s.line(42, 26, 37, 42, k, 2)
    s.line(37, 11, 41, 26, wood); s.line(41, 26, 37, 41, wood)
    s.line(35, 11, 35, 41, C("e8dcc0"))
    # nocked lightning arrow
    s.line(35, 26, 43, 26, C("5fb8ff"))
    s.poly([(43, 26), (39, 23), (39, 29)], C("d8f0ff"))
    s.px(34, 26, GOLD)
    # right arm
    s.orext(9, 28, 14, 38, green, C("62c48a"), None)
    s.orext(7, 35, 12, 39, skin, WHITE, None)
    # head
    s.ellipse(22, 15, 10, 10, k)
    s.ellipse(22, 15, 9, 10, hair)
    s.ellipse(23, 17, 7, 7, skin)
    s.ellipse(21, 14, 5, 4, SKIN)
    # fringe
    s.poly([(13, 16), (14, 7), (22, 4), (31, 8), (31, 15), (27, 10), (18, 12), (16, 17)], hair)
    s.poly([(14, 12), (20, 8), (16, 16)], hair_d)
    # side locks
    s.poly([(13, 12), (15, 22), (12, 20)], hair)
    s.poly([(31, 12), (33, 24), (30, 22)], hair)
    # ponytail
    s.poly([(30, 11), (37, 9), (41, 15), (38, 19), (36, 14), (33, 13)], k)
    s.poly([(31, 12), (36, 11), (39, 15), (37, 17), (35, 14), (32, 13)], hair)
    # eyes
    s.rect(19, 16, 20, 18, k); s.rect(25, 16, 26, 18, k)
    s.px(19, 17, C("3f7ad6")); s.px(25, 17, C("3f7ad6"))
    s.px(19, 16, WHITE); s.px(25, 16, WHITE)
    s.rect(22, 20, 23, 20, C("c96a6a"))
    s.px(17, 19, C("f0a0a8")); s.px(28, 19, C("f0a0a8"))


def hero_bram(s):
    """철벽수도사 브람 — 푸른 회색 가사, 거대 주먹, 방패"""
    k = C("1b1330"); robe = C("5a7290"); robe_l = C("8ba4c0"); robe_d = C("3c4d63")
    stone = C("9a9384"); stone_l = C("c8c2b1"); stone_d = C("6b6557")
    skin = (222, 178, 138, 255); skin_d = (176, 132, 96, 255)
    # legs
    s.rect(14, 44, 20, 53, robe_d); s.rect(24, 44, 30, 53, robe_d)
    s.orext(13, 50, 20, 55, C("4a3a2c"), C("6d5540"), C("2f231a"))
    s.orext(24, 50, 31, 55, C("4a3a2c"), C("6d5540"), C("2f231a"))
    # torso
    s.poly([(12, 24), (31, 24), (33, 45), (10, 45)], k)
    s.poly([(13, 25), (30, 25), (31, 44), (11, 44)], robe)
    s.poly([(13, 25), (19, 25), (17, 43), (12, 43)], robe_l)
    s.poly([(28, 25), (30, 25), (31, 43), (27, 43)], robe_d)
    # sash
    s.rect(13, 36, 31, 40, C("c9a15a")); s.rect(20, 35, 25, 41, C("8f5a3a"))
    # big stone gauntlets
    s.oellipse(9, 34, 8, 8, stone, stone_l, stone_d)
    s.oellipse(31, 34, 8, 8, stone, stone_l, stone_d)
    s.rect(6, 31, 12, 32, stone_d); s.rect(28, 31, 34, 32, stone_d)
    s.orext(10, 40, 14, 45, skin, skin_d, None)
    s.orext(28, 40, 32, 45, skin, skin_d, None)
    # shield on back right
    s.ellipse(36, 30, 8, 9, k); s.ellipse(36, 30, 7, 8, C("5f8f6a")); s.ellipse(36, 30, 4, 5, C("9ed6a8"))
    s.ellipse(36, 30, 2, 2, gold if False else GOLD)
    # head bald
    s.ellipse(22, 14, 10, 10, k)
    s.ellipse(22, 14, 9, 9, skin)
    s.ellipse(20, 12, 6, 5, (240, 202, 164, 255))
    # ears
    s.ellipse(12, 15, 2, 3, skin); s.ellipse(32, 15, 2, 3, skin)
    # beard
    s.poly([(15, 19), (29, 19), (28, 26), (22, 30), (16, 26)], C("d7d3c8"))
    s.poly([(17, 21), (27, 21), (26, 25), (22, 27), (18, 25)], C("f2efe6"))
    s.rect(20, 20, 25, 21, C("b9b4a6"))
    # eyes
    s.rect(18, 14, 20, 16, k); s.rect(25, 14, 27, 16, k)
    s.px(19, 14, WHITE); s.px(26, 14, WHITE)
    s.rect(17, 17, 21, 18, C("b9b4a6")); s.rect(24, 17, 28, 18, C("b9b4a6"))
    # headband
    s.rect(12, 8, 32, 10, C("3c4d63")); s.rect(13, 8, 31, 9, C("8ba4c0"))
    s.poly([(31, 9), (38, 12), (36, 15), (30, 11)], C("3c4d63"))


HEROES = {"h_lumi": hero_lumi, "h_kai": hero_kai, "h_rin": hero_rin, "h_bram": hero_bram}


# ---------------------------------------------------------------- monsters
def mon_slime(s):
    k = INK
    base = C("68d84f"); l = C("b6ff8a"); d = C("2f9436")
    s.ellipse(18, 27, 14, 10, k)
    s.ellipse(18, 26, 13, 9, base)
    s.ellipse(13, 22, 6, 4, l)
    s.ellipse(18, 31, 11, 3, d)
    # drips
    s.rect(6, 30, 8, 36, k); s.rect(7, 30, 8, 35, base)
    s.rect(27, 31, 29, 37, k); s.rect(27, 31, 28, 36, base)
    # eyes
    s.rect(11, 23, 15, 28, WHITE); s.rect(21, 23, 25, 28, WHITE)
    s.rect(13, 25, 14, 27, k); s.rect(22, 25, 23, 27, k)
    s.px(12, 24, k); s.px(21, 24, k)
    # mouth
    s.rect(15, 31, 21, 33, k); s.px(16, 31, base); s.px(19, 31, base)
    # shine
    s.px(8, 21, WHITE); s.px(9, 20, WHITE); s.px(7, 22, WHITE)


def mon_bat(s):
    k = INK
    base = C("8b5fd6"); l = C("c19bff"); d = C("5a3699")
    # wings
    s.poly([(2, 12), (12, 16), (14, 22), (7, 20), (5, 24), (3, 19)], k)
    s.poly([(3, 13), (11, 17), (12, 21), (7, 19), (5, 22), (4, 19)], base)
    s.poly([(34, 12), (24, 16), (22, 22), (29, 20), (31, 24), (33, 19)], k)
    s.poly([(33, 13), (25, 17), (24, 21), (29, 19), (31, 22), (32, 19)], base)
    s.line(5, 15, 11, 19, d); s.line(31, 15, 25, 19, d)
    # body
    s.ellipse(18, 22, 8, 9, k); s.ellipse(18, 22, 7, 8, base)
    s.ellipse(15, 19, 3, 4, l)
    # ears
    s.poly([(12, 15), (10, 7), (16, 13)], k); s.poly([(24, 15), (26, 7), (20, 13)], k)
    s.poly([(13, 14), (12, 9), (15, 13)], base); s.poly([(23, 14), (24, 9), (21, 13)], base)
    # eyes
    s.rect(13, 20, 15, 23, C("ff5a5a")); s.rect(21, 20, 23, 23, C("ff5a5a"))
    s.px(14, 21, WHITE); s.px(22, 21, WHITE)
    # fangs
    s.px(15, 27, WHITE); s.px(16, 27, WHITE); s.px(20, 27, WHITE); s.px(21, 27, WHITE)
    s.rect(16, 26, 20, 27, k)
    # feet
    s.poly([(13, 30), (12, 34), (16, 31)], d); s.poly([(23, 30), (24, 34), (20, 31)], d)


def mon_mushroom(s):
    k = INK
    cap = C("e0524f"); cap_l = C("ff8f7a"); cap_d = C("9e2f3a")
    stem = C("f0ddb4"); stem_d = C("c9b083")
    # stem
    s.orext(13, 18, 24, 33, stem, C("fff3d6"), stem_d)
    s.poly([(13, 33), (24, 33), (22, 35), (15, 35)], k)
    # cap
    s.ellipse(18, 14, 16, 10, k)
    s.ellipse(18, 14, 15, 9, cap)
    s.ellipse(14, 10, 8, 4, cap_l)
    s.ellipse(20, 17, 13, 5, cap_d)
    # spots
    for x, y, r in ((10, 11, 2), (19, 8, 2), (25, 13, 2), (15, 16, 1)):
        s.ellipse(x, y, r, r, CREAM)
    # eyes
    s.rect(13, 21, 16, 26, k); s.rect(21, 21, 24, 26, k)
    s.rect(14, 22, 15, 24, WHITE); s.rect(22, 22, 23, 24, WHITE)
    s.rect(14, 24, 15, 25, k); s.rect(22, 24, 23, 25, k)
    s.px(14, 23, k); s.px(22, 23, k)
    # mouth
    s.rect(16, 29, 21, 30, k)
    # arms
    s.line(12, 27, 8, 30, stem_d); s.line(25, 27, 29, 30, stem_d)


def mon_crab(s):
    k = INK
    base = C("4fb8e8"); l = C("9fe8ff"); d = C("2b6fa8")
    # legs
    for i, (x, y) in enumerate(((6, 24), (8, 28), (26, 28), (30, 24))):
        s.line(14 if x < 18 else 22, 27, x, y, d, 2)
        s.px(x, y, k)
    # body
    s.ellipse(18, 24, 11, 8, k); s.ellipse(18, 24, 10, 7, base)
    s.ellipse(14, 21, 5, 3, l)
    # claws
    for cx, cy, sgn in ((5, 18, -1), (31, 18, 1)):
        s.ellipse(cx, cy, 5, 5, k); s.ellipse(cx, cy, 4, 4, base)
        s.poly([(cx, cy - 3), (cx + sgn * 5, cy - 6), (cx + sgn * 4, cy - 1)], k)
        s.poly([(cx, cy + 1), (cx + sgn * 5, cy + 4), (cx + sgn * 4, cy - 1)], k)
        s.ellipse(cx - 1, cy - 1, 2, 2, l)
    # eyes on stalks
    s.rect(13, 18, 14, 21, d); s.rect(22, 18, 23, 21, d)
    s.rect(11, 15, 16, 19, WHITE); s.rect(20, 15, 25, 19, WHITE)
    s.rect(13, 16, 14, 18, k); s.rect(22, 16, 23, 18, k)
    # crystal on shell
    s.poly([(18, 10), (22, 16), (18, 22), (14, 16)], C("9ff3ff"))
    s.poly([(18, 12), (20, 16), (18, 19), (16, 16)], WHITE)
    # mouth
    s.rect(16, 28, 20, 29, k); s.px(17, 29, base); s.px(19, 29, base)


def mon_rat(s):
    k = INK
    base = C("8b93a8"); l = C("c2c9d8"); d = C("5d6479")
    # tail with gear
    s.line(31, 28, 35, 32, d); s.line(35, 32, 31, 36, d)
    s.ellipse(30, 33, 4, 4, k); s.ellipse(30, 33, 3, 3, GOLD)
    s.ellipse(30, 33, 1, 1, k)
    # body
    s.ellipse(18, 27, 12, 8, k); s.ellipse(18, 27, 11, 7, base)
    s.ellipse(15, 25, 5, 3, l)
    # head
    s.ellipse(12, 19, 9, 7, k); s.ellipse(12, 19, 8, 6, base)
    s.poly([(4, 20), (1, 17), (3, 23)], k)
    s.ellipse(11, 14, 4, 5, k); s.ellipse(11, 14, 3, 4, l)
    s.ellipse(9, 14, 2, 2, C("e8a0b0"))
    # eye
    s.rect(9, 18, 11, 20, k); s.px(10, 18, C("ff5a5a")); s.px(10, 19, k)
    # teeth
    s.poly([(3, 22), (5, 24), (6, 21)], WHITE)
    # gear on back
    s.ellipse(22, 22, 4, 4, GOLD_D); s.ellipse(22, 22, 2, 2, k)
    s.rect(24, 21, 25, 23, GOLD_D)


def mon_clockknight(s):
    k = INK
    brass = C("d8a13c"); brass_l = C("ffe08a"); brass_d = C("8f6220")
    steel = C("a8b4c8"); steel_d = C("6d7890")
    # legs
    s.rect(13, 30, 17, 35, steel_d); s.rect(20, 30, 24, 35, steel_d)
    s.rect(12, 34, 18, 36, k); s.rect(19, 34, 25, 36, k)
    # body
    s.poly([(11, 18), (25, 18), (27, 32), (9, 32)], k)
    s.poly([(12, 19), (24, 19), (25, 31), (10, 31)], brass)
    s.poly([(12, 19), (17, 19), (15, 30), (11, 30)], brass_l)
    # clock face
    s.ellipse(18, 24, 5, 5, k); s.ellipse(18, 24, 4, 4, CREAM)
    s.line(18, 24, 18, 21, k); s.line(18, 24, 20, 25, k)
    s.rect(17, 19, 19, 20, k)
    # helmet
    s.ellipse(18, 14, 8, 7, k); s.ellipse(18, 14, 7, 6, brass)
    s.rect(11, 13, 25, 15, brass_d); s.rect(12, 13, 24, 14, brass_l)
    s.rect(13, 15, 23, 17, k); s.rect(14, 15, 17, 16, C("ffe9a8")); s.rect(19, 15, 22, 16, C("ffe9a8"))
    # plume gear
    s.ellipse(26, 9, 4, 4, GOLD_D); s.ellipse(26, 9, 2, 2, k)
    # arms/spear
    s.orext(6, 20, 10, 30, steel, steel_d, None)
    s.orext(26, 20, 30, 30, steel, steel_d, None)
    s.line(31, 6, 31, 34, k); s.line(30, 8, 30, 34, brass_l)
    s.poly([(31, 3), (34, 9), (28, 9)], k); s.poly([(31, 4), (33, 8), (29, 8)], steel)
    # shield
    s.ellipse(8, 27, 5, 6, k); s.ellipse(8, 27, 4, 5, GOLD); s.ellipse(8, 27, 2, 2, k)


def mon_mimic(s):
    k = INK
    wood = C("9b5f3a"); wood_l = C("c98a5a"); wood_d = C("6a3d22")
    purple = C("6a4bd8"); purple_l = C("9b7bf5")
    # lower box
    s.orext(5, 20, 31, 33, wood, wood_l, wood_d)
    s.rect(5, 24, 31, 26, GOLD_D)
    # open lid
    s.poly([(4, 20), (8, 8), (30, 8), (33, 20)], k)
    s.poly([(6, 19), (9, 10), (29, 10), (31, 19)], purple)
    s.poly([(8, 12), (16, 11), (12, 18)], purple_l)
    # teeth
    for x in range(8, 30, 5):
        s.poly([(x, 19), (x + 2, 15), (x + 4, 19)], WHITE if False else CREAM)
    for x in range(10, 30, 5):
        s.poly([(x, 21), (x + 2, 25), (x + 4, 21)], CREAM)
    # tongue
    s.poly([(16, 22), (21, 22), (23, 28), (18, 27)], C("e0526a"))
    s.line(18, 24, 21, 26, C("a83248"))
    # eyes on lid
    s.rect(10, 12, 13, 15, k); s.rect(20, 12, 23, 15, k)
    s.rect(11, 13, 12, 14, C("ffe066")); s.rect(21, 13, 22, 14, C("ffe066"))
    # lock
    s.rect(16, 26, 20, 30, k); s.rect(17, 26, 19, 29, GOLD)


def mon_wisp(s):
    k = INK
    blue = C("6fd3ff"); blue_l = C("d8f6ff"); blue_d = C("2b8fc9")
    # flame body
    s.poly([(18, 3), (24, 12), (23, 18), (27, 26), (22, 33), (14, 33), (9, 26), (13, 18), (12, 12)], k)
    s.poly([(18, 5), (22, 13), (21, 19), (25, 26), (21, 31), (15, 31), (11, 26), (14, 19), (14, 13)], blue)
    s.poly([(18, 9), (20, 15), (19, 21), (22, 26), (19, 29), (16, 26), (15, 20), (16, 15)], blue_l)
    s.poly([(18, 13), (19, 19), (17, 24), (19, 26), (20, 22), (19, 17)], WHITE)
    # face
    s.rect(15, 21, 17, 23, k); s.rect(20, 21, 22, 23, k)
    s.px(16, 21, C("1b3a6a")); s.px(21, 21, C("1b3a6a"))
    s.rect(17, 26, 20, 27, k)
    # sparkles
    s.px(8, 12, blue_l); s.px(27, 10, blue_l); s.px(6, 24, blue); s.px(29, 22, blue)


def mon_toad(s):
    k = INK
    base = C("e8722f"); l = C("ffb066"); d = C("a8431a")
    # body
    s.ellipse(18, 26, 14, 10, k); s.ellipse(18, 26, 13, 9, base)
    s.ellipse(14, 23, 6, 4, l)
    # eyes
    s.ellipse(11, 17, 5, 5, k); s.ellipse(11, 17, 4, 4, base)
    s.ellipse(25, 17, 5, 5, k); s.ellipse(25, 17, 4, 4, base)
    s.rect(10, 15, 13, 19, WHITE); s.rect(23, 15, 26, 19, WHITE)
    s.rect(11, 16, 12, 18, k); s.rect(24, 16, 25, 18, k)
    # mouth
    s.arc = None
    s.rect(10, 27, 26, 29, k)
    s.rect(11, 27, 25, 28, C("5a2018"))
    # spots
    s.ellipse(22, 24, 3, 2, d); s.ellipse(8, 26, 2, 2, d)
    # legs
    s.poly([(4, 30), (10, 32), (10, 36), (3, 35)], k)
    s.poly([(32, 30), (26, 32), (26, 36), (33, 35)], k)
    # fire on back
    s.poly([(18, 12), (20, 6), (22, 11), (24, 5), (24, 13)], C("ff8a2a"))
    s.px(21, 9, C("ffe066"))


def mon_imp(s):
    k = INK
    base = C("e0524f"); l = C("ff8f7a"); d = C("9e2f3a")
    # wings
    s.poly([(4, 12), (12, 16), (12, 24), (6, 22)], k)
    s.poly([(5, 13), (11, 17), (11, 22), (7, 21)], d)
    s.poly([(32, 12), (24, 16), (24, 24), (30, 22)], k)
    s.poly([(31, 13), (25, 17), (25, 22), (29, 21)], d)
    # body
    s.ellipse(18, 25, 9, 8, k); s.ellipse(18, 25, 8, 7, base)
    s.ellipse(15, 22, 3, 3, l)
    # head
    s.ellipse(18, 15, 8, 7, k); s.ellipse(18, 15, 7, 6, base)
    # horns
    s.poly([(11, 10), (8, 4), (14, 9)], k); s.poly([(25, 10), (28, 4), (22, 9)], k)
    s.poly([(12, 10), (10, 6), (14, 10)], CREAM); s.poly([(24, 10), (26, 6), (22, 10)], CREAM)
    # eyes
    s.rect(13, 14, 16, 17, C("ffe066")); s.rect(20, 14, 23, 17, C("ffe066"))
    s.rect(14, 15, 15, 16, k); s.rect(21, 15, 22, 16, k)
    # grin
    s.rect(14, 19, 22, 20, k); s.px(15, 20, WHITE); s.px(17, 20, WHITE); s.px(19, 20, WHITE); s.px(21, 20, WHITE)
    # pitchfork
    s.line(31, 15, 31, 36, C("6d4227")); s.rect(28, 12, 34, 14, k)
    s.px(28, 10, k); s.px(31, 10, k); s.px(34, 10, k)
    # legs
    s.poly([(13, 32), (11, 36), (16, 33)], d); s.poly([(23, 32), (25, 36), (20, 33)], d)


def mon_hound(s):
    k = INK
    base = C("4a3a58"); l = C("7d6a94"); d = C("2c2138")
    # body
    s.ellipse(18, 27, 13, 8, k); s.ellipse(18, 27, 12, 7, base)
    s.ellipse(15, 25, 5, 3, l)
    # legs
    s.rect(9, 31, 12, 36, k); s.rect(24, 31, 27, 36, k)
    s.rect(10, 31, 11, 35, d); s.rect(25, 31, 26, 35, d)
    # head
    s.ellipse(9, 21, 8, 7, k); s.ellipse(9, 21, 7, 6, base)
    s.poly([(2, 22), (0, 25), (5, 24)], k)
    s.poly([(3, 22), (1, 24), (5, 23)], d)
    # ears
    s.poly([(6, 15), (5, 8), (11, 14)], k); s.poly([(7, 15), (7, 10), (10, 14)], d)
    # eye + teeth
    s.rect(6, 19, 8, 21, k); s.px(7, 19, C("ffcf4d"))
    s.poly([(2, 25), (4, 27), (5, 24)], WHITE)
    # flame mane
    s.poly([(14, 19), (17, 12), (19, 18), (22, 11), (23, 19), (26, 14), (25, 22)], C("ff7a2a"))
    s.poly([(16, 19), (18, 14), (20, 19), (22, 14), (23, 20)], C("ffcf4d"))
    s.px(19, 16, WHITE)
    # tail flame
    s.poly([(30, 24), (35, 20), (33, 27), (36, 28), (31, 30)], C("ff7a2a"))
    s.px(33, 25, C("ffe066"))


def mon_golem(s):
    k = INK
    base = C("7d8aa3"); l = C("b3bfd4"); d = C("4d586e"); core = C("5fd8ff")
    # legs
    s.orext(10, 30, 16, 37, base, l, d)
    s.orext(21, 30, 27, 37, base, l, d)
    # torso
    s.poly([(9, 14), (28, 14), (30, 32), (7, 32)], k)
    s.poly([(10, 15), (27, 15), (28, 31), (8, 31)], base)
    s.poly([(10, 15), (17, 15), (15, 30), (9, 30)], l)
    s.poly([(25, 15), (27, 15), (28, 30), (24, 30)], d)
    # core
    s.ellipse(18, 23, 4, 4, k); s.ellipse(18, 23, 3, 3, core); s.ellipse(17, 22, 1, 1, WHITE)
    # arms
    s.orext(2, 16, 9, 29, base, l, d)
    s.orext(28, 16, 35, 29, base, l, d)
    s.ellipse(4, 30, 5, 4, k); s.ellipse(4, 30, 4, 3, d)
    s.ellipse(33, 30, 5, 4, k); s.ellipse(33, 30, 4, 3, d)
    # head
    s.orext(13, 6, 24, 15, base, l, d)
    s.rect(15, 9, 18, 11, k); s.rect(20, 9, 23, 11, k)
    s.rect(16, 9, 17, 10, core); s.rect(21, 9, 22, 10, core)
    # runes
    s.px(12, 19, core); s.px(24, 19, core); s.px(18, 28, core)


def mon_wraith(s):
    k = INK
    base = C("9fb8d8"); l = C("dce9ff"); d = C("5d7699")
    # hood + body
    s.poly([(18, 3), (29, 12), (31, 26), (26, 37), (20, 33), (18, 38), (15, 33), (9, 37), (6, 26), (8, 12)], k)
    s.poly([(18, 5), (27, 13), (29, 26), (25, 34), (20, 31), (18, 35), (15, 31), (10, 34), (7, 26), (9, 13)], base)
    s.poly([(18, 7), (24, 14), (25, 25), (21, 30), (18, 26), (15, 30), (11, 25), (12, 14)], C("3f5273"))
    # face void
    s.ellipse(18, 16, 5, 6, k)
    s.rect(15, 14, 17, 16, C("5fd8ff")); s.rect(20, 14, 21, 16, C("5fd8ff"))
    # wispy bottom
    s.poly([(7, 30), (11, 36), (14, 32), (18, 38), (22, 32), (25, 36), (29, 30), (27, 37), (18, 41), (9, 37)], k)
    s.poly([(9, 31), (12, 35), (15, 31), (18, 36), (21, 31), (24, 35), (27, 31), (25, 36), (18, 39), (10, 36)], d)
    # hands
    s.poly([(5, 24), (2, 28), (6, 29), (7, 26)], l)
    s.poly([(31, 24), (34, 28), (30, 29), (29, 26)], l)


MONSTERS = {"m_slime": mon_slime, "m_bat": mon_bat, "m_mushroom": mon_mushroom, "m_crab": mon_crab,
            "m_rat": mon_rat, "m_clockknight": mon_clockknight, "m_mimic": mon_mimic, "m_wisp": mon_wisp,
            "m_toad": mon_toad, "m_imp": mon_imp, "m_hound": mon_hound, "m_golem": mon_golem,
            "m_wraith": mon_wraith}


# ---------------------------------------------------------------- bosses
def boss_queen(s):
    k = INK
    crys = C("8fe8ff"); crys_l = C("e8fbff"); crys_d = C("3f9fc9")
    robe = C("4f3a9e"); robe_l = C("8b6cf0"); robe_d = C("32226b")
    skin = (200, 230, 240, 255)
    # gown
    s.poly([(20, 24), (44, 24), (54, 60), (10, 60)], k)
    s.poly([(22, 25), (42, 25), (50, 58), (14, 58)], robe)
    s.poly([(22, 25), (30, 25), (26, 57), (16, 57)], robe_l)
    s.poly([(40, 25), (42, 25), (48, 57), (42, 57)], robe_d)
    # crystal patterns on gown
    for x, y in ((20, 34), (28, 44), (38, 38), (44, 48), (24, 52)):
        s.poly([(x, y - 4), (x + 3, y), (x, y + 4), (x - 3, y)], crys_l)
    # arms
    s.poly([(20, 28), (12, 40), (16, 42), (24, 32)], robe)
    s.poly([(44, 28), (52, 40), (48, 42), (40, 32)], robe_d)
    s.ellipse(12, 42, 3, 3, skin); s.ellipse(52, 42, 3, 3, skin)
    # staff
    s.line(52, 18, 56, 56, C("6d4227"), 2)
    s.poly([(52, 8), (58, 16), (52, 22), (46, 16)], k)
    s.poly([(52, 10), (56, 16), (52, 20), (48, 16)], crys)
    s.poly([(52, 12), (54, 16), (52, 18), (50, 16)], WHITE)
    # head
    s.ellipse(32, 17, 10, 11, k)
    s.ellipse(32, 18, 9, 10, skin)
    s.ellipse(29, 15, 5, 5, (230, 245, 250, 255))
    # eyes
    s.rect(27, 18, 30, 21, k); s.rect(34, 18, 37, 21, k)
    s.rect(28, 18, 29, 19, C("5fd8ff")); s.rect(35, 18, 36, 19, C("5fd8ff"))
    s.rect(30, 24, 34, 25, C("9e6a8a"))
    # hair
    s.poly([(22, 16), (24, 8), (32, 5), (40, 8), (42, 16), (38, 12), (26, 12)], C("d8e8f0"))
    # crown
    s.poly([(20, 10), (23, 0), (27, 7), (32, -2), (37, 7), (41, 0), (44, 10)], k)
    s.poly([(22, 9), (24, 3), (27, 8), (32, 1), (37, 8), (40, 3), (42, 9)], crys)
    s.px(32, 4, WHITE); s.px(24, 6, crys_l); s.px(40, 6, crys_l)
    # shoulder crystals
    s.poly([(16, 24), (18, 16), (22, 24)], crys)
    s.poly([(42, 24), (46, 16), (48, 24)], crys)
    s.px(18, 21, WHITE); s.px(46, 21, WHITE)


def boss_titan(s):
    k = INK
    brass = C("c9903c"); brass_l = C("ffe08a"); brass_d = C("7d5418")
    steel = C("8fa0bd"); steel_d = C("5a6884")
    # legs
    s.orext(20, 44, 30, 59, steel, None, steel_d)
    s.orext(36, 44, 46, 59, steel, None, steel_d)
    s.rect(16, 56, 32, 60, k); s.rect(34, 56, 50, 60, k)
    # torso
    s.poly([(18, 20), (48, 20), (52, 46), (14, 46)], k)
    s.poly([(20, 21), (46, 21), (49, 45), (17, 45)], brass)
    s.poly([(20, 21), (31, 21), (27, 44), (17, 44)], brass_l)
    s.poly([(43, 21), (46, 21), (48, 44), (41, 44)], brass_d)
    # clock face chest
    s.ellipse(33, 32, 10, 10, k); s.ellipse(33, 32, 9, 9, CREAM)
    for i in range(12):
        a = i / 12 * math.tau
        s.px(33 + round(math.cos(a) * 7), 32 + round(math.sin(a) * 7), k)
    s.line(33, 32, 33, 26, k); s.line(33, 32, 39, 34, k)
    s.ellipse(33, 32, 1, 1, C("c93a4a"))
    # shoulder gears
    for cx in (15, 51):
        s.ellipse(cx, 24, 9, 9, k); s.ellipse(cx, 24, 8, 8, brass_d)
        for i in range(8):
            a = i / 8 * math.tau
            s.rect(cx + round(math.cos(a) * 9) - 1, 24 + round(math.sin(a) * 9) - 1,
                   cx + round(math.cos(a) * 9) + 1, 24 + round(math.sin(a) * 9) + 1, brass)
        s.ellipse(cx, 24, 3, 3, k)
    # arms + hammer
    s.orext(4, 26, 13, 46, steel, None, steel_d)
    s.orext(52, 26, 60, 46, steel, None, steel_d)
    s.ellipse(8, 47, 6, 5, k); s.ellipse(8, 47, 5, 4, brass_d)
    s.ellipse(56, 47, 6, 5, k); s.ellipse(56, 47, 5, 4, brass_d)
    s.line(60, 20, 60, 40, C("6d4227"), 3)
    s.orext(53, 10, 66, 22, steel, C("c2c9d8"), steel_d)
    # head
    s.orext(24, 8, 42, 21, brass, brass_l, brass_d)
    s.rect(26, 12, 32, 17, k); s.rect(34, 12, 40, 17, k)
    s.rect(27, 13, 29, 15, C("ffe066")); s.rect(35, 13, 37, 15, C("ffe066"))
    s.rect(26, 18, 40, 19, brass_d)
    for x in range(27, 40, 3):
        s.px(x, 18, k)
    # antenna
    s.line(33, 8, 33, 3, brass_d); s.ellipse(33, 2, 2, 2, C("ff6a3a"))


def boss_dragon(s):
    k = INK
    base = C("b8323f"); l = C("ff6a5a"); d = C("6d1a2c")
    belly = C("ffb04d"); belly_d = C("c97a21")
    # wings
    s.poly([(6, 20), (22, 18), (20, 34), (12, 42), (10, 30), (4, 34)], k)
    s.poly([(8, 21), (20, 20), (18, 33), (12, 39), (11, 29), (7, 32)], d)
    s.line(10, 24, 17, 31, base); s.line(8, 28, 14, 34, base)
    s.poly([(58, 20), (42, 18), (44, 34), (52, 42), (54, 30), (60, 34)], k)
    s.poly([(56, 21), (44, 20), (46, 33), (52, 39), (53, 29), (57, 32)], d)
    # tail
    s.poly([(52, 44), (62, 50), (58, 54), (64, 56), (50, 56)], k)
    s.poly([(52, 45), (59, 50), (56, 52), (60, 54), (50, 54)], base)
    s.poly([(62, 49), (66, 53), (60, 52)], l)
    # body
    s.ellipse(34, 40, 18, 14, k); s.ellipse(34, 40, 17, 13, base)
    s.ellipse(34, 44, 11, 8, belly); s.ellipse(30, 42, 5, 4, C("ffd08a"))
    s.ellipse(28, 34, 6, 4, l)
    # legs
    s.poly([(22, 50), (18, 58), (26, 54)], k); s.poly([(46, 50), (50, 58), (42, 54)], k)
    # neck + head
    s.poly([(40, 30), (48, 20), (54, 24), (46, 36)], k)
    s.poly([(41, 31), (48, 21), (52, 24), (45, 34)], base)
    s.ellipse(50, 20, 10, 8, k); s.ellipse(50, 20, 9, 7, base)
    s.poly([(58, 18), (66, 22), (58, 26)], k)
    s.poly([(59, 20), (64, 22), (59, 24)], l)
    # horns
    s.poly([(44, 13), (38, 4), (46, 11)], k)
    s.poly([(45, 12), (41, 6), (46, 11)], CREAM)
    s.poly([(54, 12), (58, 3), (58, 12)], k)
    s.poly([(55, 11), (57, 5), (57, 11)], CREAM)
    # eye
    s.rect(50, 17, 54, 19, k); s.rect(51, 17, 53, 18, C("ffe066"))
    s.px(52, 17, k)
    # teeth + smoke
    for x in range(54, 64, 3):
        s.poly([(x, 24), (x + 1, 27), (x + 2, 24)], CREAM)
    s.px(65, 20, C("ff8a2a")); s.px(67, 18, C("ffcf4d")); s.px(68, 21, C("ff8a2a"))
    # spikes
    for x, y in ((28, 27), (34, 25), (40, 27), (24, 31)):
        s.poly([(x, y), (x + 2, y - 5), (x + 4, y)], CREAM)


BOSSES = {"b_queen": boss_queen, "b_titan": boss_titan, "b_dragon": boss_dragon}


# ---------------------------------------------------------------- icons
def icon_orb(s, cx, cy, r, base, light, dark, glow=None):
    s.ellipse(cx, cy, r + 1, r + 1, INK)
    s.ellipse(cx, cy, r, r, base)
    s.ellipse(cx - r // 3, cy - r // 3, max(1, r // 2), max(1, r // 2), light)
    s.d.arc([cx - r, cy - r, cx + r, cy + r], 20, 160, fill=dark, width=2)


def ico_magic(s):
    icon_orb(s, 12, 13, 8, C("4f8fe8"), C("9fd0ff"), C("2b5aa8"))
    s.px(8, 9, WHITE); s.px(9, 8, WHITE)


def ico_split(s):
    for cx, cy, r in ((8, 9, 5), (16, 9, 5), (12, 17, 5)):
        s.ellipse(cx, cy, r + 1, r + 1, INK); s.ellipse(cx, cy, r, r, C("7ee0ff"))
        s.ellipse(cx - 1, cy - 1, 2, 2, WHITE)


def ico_pierce(s):
    s.poly([(4, 4), (21, 18), (18, 21), (1, 7)], INK)
    s.poly([(5, 5), (20, 18), (19, 19), (3, 7)], C("cfd6e6"))
    s.poly([(16, 15), (22, 21), (21, 12)], INK)
    s.poly([(17, 16), (21, 20), (20, 14)], C("9b7bf5"))


def ico_chain(s):
    s.poly([(15, 1), (7, 11), (12, 11), (8, 22), (19, 9), (13, 9)], INK)
    s.poly([(14, 3), (9, 10), (13, 10), (10, 19), (17, 10), (13, 10)], C("ffe066"))
    s.px(13, 6, WHITE)


def ico_flame(s):
    s.poly([(12, 1), (18, 10), (17, 14), (21, 20), (16, 23), (7, 23), (3, 17), (7, 12), (6, 8)], INK)
    s.poly([(12, 3), (16, 11), (15, 14), (19, 19), (15, 21), (8, 21), (5, 17), (8, 12), (7, 9)], C("ff7a2a"))
    s.poly([(12, 8), (14, 13), (13, 16), (16, 19), (12, 21), (9, 18), (10, 14)], C("ffd76a"))
    s.px(12, 15, WHITE)


def ico_shield(s):
    s.poly([(12, 2), (21, 6), (19, 17), (12, 22), (5, 17), (3, 6)], INK)
    s.poly([(12, 4), (19, 7), (17, 16), (12, 20), (7, 16), (5, 7)], C("4f8fe8"))
    s.poly([(12, 6), (16, 8), (12, 9)], C("9fd0ff"))
    s.rect(11, 9, 13, 16, GOLD)


def ico_bat(s):
    s.poly([(2, 6), (9, 9), (10, 14), (5, 12), (4, 15), (2, 11)], INK)
    s.poly([(22, 6), (15, 9), (14, 14), (19, 12), (20, 15), (22, 11)], INK)
    s.ellipse(12, 12, 5, 6, INK); s.ellipse(12, 12, 4, 5, C("8b5fd6"))
    s.poly([(8, 8), (7, 4), (10, 7)], INK); s.poly([(16, 8), (17, 4), (14, 7)], INK)
    s.px(10, 11, C("ff5a5a")); s.px(14, 11, C("ff5a5a"))
    s.px(11, 15, WHITE); s.px(13, 15, WHITE)


def ico_boulder(s):
    s.poly([(4, 12), (2, 8), (6, 4), (12, 2), (18, 5), (22, 10), (20, 16), (15, 21), (8, 20), (4, 17)], INK)
    s.poly([(6, 12), (5, 9), (8, 6), (13, 4), (17, 7), (20, 11), (18, 15), (14, 19), (9, 18), (6, 16)], C("9a9384"))
    s.poly([(8, 8), (12, 5), (14, 8), (10, 12)], C("c8c2b1"))
    s.px(9, 15, C("6b6557")); s.px(15, 15, C("6b6557"))


def ico_rubber(s):
    icon_orb(s, 12, 12, 7, C("ff7aa8"), C("ffc0d8"), C("b83a68"))
    s.d.arc([3, 14, 21, 24], 200, 340, fill=WHITE, width=1)
    s.px(8, 7, WHITE)


def ico_poison(s):
    s.poly([(12, 2), (16, 10), (18, 18), (12, 21), (6, 18), (8, 10)], INK)
    s.poly([(12, 4), (15, 11), (16, 17), (12, 19), (8, 17), (9, 11)], C("7ee06a"))
    s.poly([(12, 7), (13, 12), (12, 16), (10, 13)], C("d8ffb0"))
    s.px(12, 17, C("2f9436"))


def ico_frost(s):
    s.line(12, 3, 12, 21, INK); s.line(4, 7, 20, 17, INK); s.line(4, 17, 20, 7, INK)
    s.line(12, 4, 12, 20, C("9fe8ff")); s.line(5, 8, 19, 17, C("9fe8ff")); s.line(5, 16, 19, 7, C("9fe8ff"))
    for x, y in ((12, 3), (12, 21), (4, 7), (20, 17), (4, 17), (20, 7)):
        s.px(x, y, WHITE)
    s.rect(11, 11, 13, 13, C("d8f6ff"))


def ico_comet(s):
    s.poly([(2, 20), (12, 10), (22, 3), (19, 9), (9, 18)], INK)
    s.poly([(4, 20), (12, 12), (20, 5), (17, 10), (9, 18)], C("ff8a2a"))
    s.ellipse(17, 8, 5, 5, INK); s.ellipse(17, 8, 4, 4, C("ffd76a"))
    s.px(16, 6, WHITE)


def ico_drill(s):
    s.poly([(12, 2), (20, 8), (20, 14), (12, 22), (4, 14), (4, 8)], INK)
    s.poly([(12, 4), (18, 9), (18, 13), (12, 20), (6, 13), (6, 9)], C("cfd6e6"))
    s.line(12, 5, 12, 19, C("8994ad")); s.line(8, 10, 16, 16, C("8994ad"))
    s.rect(10, 7, 14, 9, C("6d4227"))


def ico_echo(s):
    for r in (4, 8):
        s.d.arc([12 - r, 12 - r, 12 + r, 12 + r], 150, 390, fill=INK, width=2)
        s.d.arc([12 - r, 12 - r, 12 + r, 12 + r], 150, 390, fill=C("c58bff"), width=1)
    s.ellipse(12, 12, 3, 3, INK); s.ellipse(12, 12, 2, 2, C("ffe066"))


def ico_mirror(s):
    s.poly([(8, 2), (16, 2), (20, 8), (20, 22), (4, 22), (4, 8)], INK)
    s.poly([(9, 3), (15, 3), (18, 8), (18, 20), (6, 20), (6, 8)], C("9fe8ff"))
    s.poly([(9, 4), (12, 4), (8, 12), (7, 9)], WHITE)
    s.line(6, 16, 18, 8, C("4f8fe8"))


def ico_coin(s):
    s.ellipse(12, 12, 9, 9, INK); s.ellipse(12, 12, 8, 8, GOLD)
    s.ellipse(12, 12, 5, 5, GOLD_D); s.ellipse(12, 12, 4, 4, GOLD)
    s.rect(11, 9, 13, 15, GOLD_D); s.px(10, 9, GOLD_D); s.px(14, 9, GOLD_D)
    s.px(8, 6, WHITE)


def ico_light(s):
    icon_orb(s, 12, 12, 7, C("fff2a8"), C("ffffff"), C("d8a13c"))
    for a in range(0, 360, 45):
        x = 12 + round(math.cos(math.radians(a)) * 9)
        y = 12 + round(math.sin(math.radians(a)) * 9)
        s.px(x, y, GOLD)


def ico_anchor(s):
    s.line(12, 4, 12, 20, INK, 2); s.d.arc([4, 10, 20, 22], 0, 180, fill=INK, width=2)
    s.line(12, 5, 12, 19, C("9fb8d8"), 1); s.d.arc([5, 11, 19, 21], 0, 180, fill=C("9fb8d8"), width=1)
    s.ellipse(12, 3, 3, 3, INK); s.ellipse(12, 3, 2, 2, GOLD)


def ico_quake(s):
    # 균열 망치
    s.rect(3, 8, 14, 13, C("8a5a34")); s.rect(3, 8, 14, 10, C("b5794b"))
    s.line(13, 10, 21, 19, C("6d4227"), 3); s.line(13, 10, 21, 19, C("a8713f"), 1)
    s.poly([(16, 2), (22, 2), (22, 8), (16, 8)], C("cfd6e6"))
    for x, y in ((5, 16), (8, 20), (12, 17), (16, 22), (19, 12)):
        s.px(x, y, C("ffd76a"))


def ico_prism(s):
    s.poly([(12, 2), (22, 20), (2, 20)], INK)
    s.poly([(12, 5), (20, 19), (4, 19)], C("bff4ff"))
    s.poly([(12, 5), (16, 19), (4, 19)], C("9fe8ff"))
    s.line(12, 6, 12, 18, C("ffffff"))
    s.px(8, 17, C("ff8fc7")); s.px(16, 17, C("ffe066")); s.px(12, 14, WHITE)


def ico_storm(s):
    s.ellipse(9, 9, 7, 5, INK); s.ellipse(16, 8, 6, 5, INK); s.ellipse(12, 10, 9, 5, INK)
    s.ellipse(9, 8, 6, 4, C("7a86b8")); s.ellipse(16, 7, 5, 4, C("7a86b8")); s.ellipse(12, 9, 8, 4, C("9aa6d8"))
    s.poly([(13, 11), (7, 19), (12, 19), (10, 24), (18, 15), (13, 15)], INK)
    s.poly([(13, 12), (9, 18), (12, 18), (11, 22), (16, 15), (13, 15)], C("ffe066"))


def ico_magnet(s):
    s.d.arc([3, 4, 21, 22], 0, 180, fill=INK, width=6)
    s.d.arc([4, 5, 20, 21], 0, 180, fill=C("e0524f"), width=4)
    s.rect(2, 14, 7, 22, INK); s.rect(3, 14, 6, 21, C("cfd6e6"))
    s.rect(17, 14, 22, 22, INK); s.rect(18, 14, 21, 21, C("cfd6e6"))
    s.px(4, 16, WHITE)


def ico_seal(s):
    s.ellipse(11, 11, 9, 9, INK); s.ellipse(11, 11, 8, 8, GOLD_D); s.ellipse(11, 11, 6, 6, GOLD)
    for i in range(5):
        a = -math.pi / 2 + i * math.tau / 5
        s.px(11 + round(math.cos(a) * 4), 11 + round(math.sin(a) * 4), C("7a3f10"))
    s.rect(10, 18, 12, 22, C("9a6414")); s.poly([(8, 22), (14, 22), (11, 26)], C("e0524f"))


def ico_anvil(s):
    s.rect(2, 8, 20, 12, INK); s.rect(3, 9, 19, 11, C("7a86a8"))
    s.poly([(7, 12), (15, 12), (10, 18), (16, 22), (4, 22), (8, 18)], INK)
    s.poly([(8, 12), (14, 12), (10, 17), (15, 21), (5, 21), (9, 17)], C("9aa6c8"))
    s.rect(6, 21, 16, 23, C("5a6488"))


def ico_grail(s):
    s.poly([(5, 4), (17, 4), (15, 13), (11, 16), (7, 13)], INK)
    s.poly([(6, 5), (16, 5), (14, 12), (11, 14), (8, 12)], GOLD)
    s.rect(10, 15, 12, 20, GOLD_D); s.rect(6, 20, 16, 22, GOLD)
    s.px(8, 6, WHITE); s.px(9, 8, C("9fe8ff")); s.px(13, 9, C("9fe8ff"))


def ico_tempest(s):
    s.ellipse(11, 11, 9, 9, INK); s.ellipse(11, 11, 8, 8, C("3a2f63"))
    s.d.arc([4, 4, 18, 18], 30, 250, fill=C("9fe8ff"), width=2)
    s.poly([(12, 3), (8, 12), (12, 12), (10, 19), (16, 9), (12, 9)], GOLD)
    s.px(6, 8, WHITE)


def ico_sand(s):
    s.poly([(5, 3), (17, 3), (12, 11), (17, 21), (5, 21), (12, 11)], INK)
    s.poly([(6, 4), (16, 4), (11, 11)], C("ffd76a"))
    s.poly([(7, 20), (15, 20), (11, 12)], C("e8a62a"))
    s.px(9, 7, WHITE); s.px(12, 16, C("b5794b"))


def ico_spectrum(s):
    s.ellipse(11, 12, 7, 7, INK); s.ellipse(11, 12, 6, 6, C("fff6e0"))
    for i, c in enumerate(("ff5a5a", "ffd76a", "7ee06a", "5fa8ff", "c58bff")):
        s.rect(15 + i * 2, 4, 16 + i * 2, 20, C(c))
    s.px(9, 10, WHITE)


BALL_ICONS = {"ball_magic": ico_magic, "ball_split": ico_split, "ball_pierce": ico_pierce,
              "ball_chain": ico_chain, "ball_flame": ico_flame, "ball_shield": ico_shield,
              "ball_bat": ico_bat, "ball_boulder": ico_boulder, "ball_rubber": ico_rubber,
              "ball_poison": ico_poison, "ball_frost": ico_frost, "ball_comet": ico_comet,
              "ball_drill": ico_drill, "ball_echo": ico_echo, "ball_mirror": ico_mirror,
              "ball_coin": ico_coin, "ball_light": ico_light,
              "ball_quake": ico_quake, "ball_prism": ico_prism, "ball_storm": ico_storm, "ball_magnet": ico_magnet}


# ---------------------------------------------------------------- relics
def relic(name, draw):
    s = Spr(22, 22)
    draw(s)
    s.outline()
    return s


def r_heart(s):
    s.poly([(11, 20), (2, 11), (2, 5), (6, 2), (11, 6), (16, 2), (20, 5), (20, 11)], INK)
    s.poly([(11, 18), (4, 10), (4, 6), (6, 4), (11, 8), (16, 4), (18, 6), (18, 10)], C("e0524f"))
    s.poly([(7, 5), (10, 7), (8, 10), (5, 7)], C("ff9a8f"))


def r_sword(s):
    s.poly([(11, 1), (16, 8), (13, 15), (10, 15), (7, 8)], INK)
    s.poly([(11, 2), (15, 8), (12, 14), (10, 14), (8, 8)], C("cfd6e6"))
    s.rect(5, 14, 17, 16, INK); s.rect(6, 14, 16, 15, GOLD)
    s.rect(10, 16, 12, 21, C("6d4227"))


def r_star(s):
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        r = 10 if i % 2 == 0 else 4
        pts.append((11 + math.cos(a) * r, 11 + math.sin(a) * r))
    s.poly(pts, INK)
    pts2 = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        r = 8 if i % 2 == 0 else 3
        pts2.append((11 + math.cos(a) * r, 11 + math.sin(a) * r))
    s.poly(pts2, GOLD)
    s.px(9, 7, WHITE)


def r_feather(s):
    s.poly([(17, 2), (20, 8), (12, 18), (4, 20), (6, 12)], INK)
    s.poly([(16, 4), (18, 8), (12, 16), (6, 18), (8, 12)], C("9fe8ff"))
    s.line(16, 4, 6, 18, C("4f8fe8"))
    for x, y in ((13, 8), (10, 11), (8, 14)):
        s.px(x, y, WHITE)


def r_crystal(s):
    s.poly([(11, 1), (18, 8), (15, 20), (7, 20), (4, 8)], INK)
    s.poly([(11, 2), (16, 8), (14, 18), (8, 18), (6, 8)], C("8fe8ff"))
    s.poly([(11, 2), (12, 8), (9, 18), (8, 18), (6, 8)], C("e8fbff"))
    s.poly([(12, 8), (16, 8), (14, 18), (12, 18)], C("3f9fc9"))


def r_bomb(s):
    s.ellipse(10, 14, 8, 7, INK); s.ellipse(10, 14, 7, 6, C("3a3a4a"))
    s.px(6, 11, C("6d6d88")); s.px(7, 10, C("8b8ba8"))
    s.line(15, 8, 18, 4, C("6d4227"), 2)
    s.px(19, 3, C("ff8a2a")); s.px(19, 2, C("ffd76a")); s.px(20, 4, C("ff8a2a"))


def r_eye(s):
    s.ellipse(11, 11, 9, 7, INK); s.ellipse(11, 11, 8, 6, CREAM)
    s.ellipse(11, 11, 4, 4, C("4f8fe8")); s.ellipse(11, 11, 2, 2, INK)
    s.px(9, 9, WHITE)


def r_clover(s):
    for cx, cy in ((8, 8), (14, 8), (8, 14), (14, 14)):
        s.ellipse(cx, cy, 4, 4, INK); s.ellipse(cx, cy, 3, 3, C("58c46a"))
    s.line(11, 14, 14, 20, C("2f7a3a"), 2)


def r_bell(s):
    s.poly([(4, 16), (6, 6), (11, 2), (16, 6), (18, 16)], INK)
    s.poly([(5, 15), (7, 7), (11, 4), (15, 7), (17, 15)], GOLD)
    s.rect(3, 16, 19, 18, INK); s.rect(4, 16, 18, 17, GOLD_D)
    s.ellipse(11, 20, 2, 2, GOLD_D)
    s.px(10, 5, WHITE)


def r_book(s):
    s.rect(3, 3, 19, 20, INK); s.rect(4, 4, 18, 19, C("5a4a9e"))
    s.rect(6, 3, 7, 20, GOLD_D)
    s.rect(10, 6, 16, 8, CREAM); s.rect(10, 10, 16, 12, CREAM); s.rect(10, 14, 14, 15, CREAM)
    s.px(15, 16, GOLD)


def r_key(s):
    s.ellipse(7, 7, 5, 5, INK); s.ellipse(7, 7, 3, 3, GOLD)
    s.rect(9, 10, 11, 20, INK); s.rect(10, 10, 10, 19, GOLD_D)
    s.rect(11, 14, 16, 16, GOLD_D); s.rect(11, 18, 14, 19, GOLD_D)


def r_horn(s):
    s.poly([(3, 18), (8, 10), (16, 4), (20, 2), (18, 8), (12, 13), (8, 20)], INK)
    s.poly([(5, 17), (9, 11), (16, 6), (18, 4), (16, 9), (11, 13), (8, 18)], C("e8dcc0"))
    s.line(8, 16, 14, 9, C("c9b083"))


def r_hourglass(s):
    s.rect(4, 2, 18, 5, INK); s.rect(4, 17, 18, 20, INK)
    s.poly([(6, 5), (16, 5), (11, 11), (16, 17), (6, 17), (11, 11)], INK)
    s.poly([(7, 6), (15, 6), (11, 10)], C("9fe8ff"))
    s.poly([(7, 16), (15, 16), (11, 12)], C("9fe8ff"))
    s.rect(10, 10, 12, 12, GOLD)


def r_compass(s):
    s.ellipse(11, 11, 9, 9, INK); s.ellipse(11, 11, 8, 8, C("e8dcc0"))
    s.poly([(11, 3), (14, 11), (11, 19), (8, 11)], INK)
    s.poly([(11, 4), (13, 11), (11, 11)], C("e0524f"))
    s.poly([(11, 11), (13, 11), (11, 18)], C("4f8fe8"))
    s.ellipse(11, 11, 1, 1, INK)


def r_moon(s):
    s.ellipse(11, 11, 9, 9, INK)
    s.ellipse(11, 11, 8, 8, C("ffe9a8"))
    s.ellipse(15, 8, 6, 6, (0, 0, 0, 0))
    s.px(7, 7, GOLD); s.px(5, 12, GOLD); s.px(8, 16, GOLD)


def r_sun(s):
    s.ellipse(11, 11, 6, 6, INK); s.ellipse(11, 11, 5, 5, C("ffcf4d"))
    for a in range(0, 360, 45):
        s.line(11 + round(math.cos(math.radians(a)) * 7), 11 + round(math.sin(math.radians(a)) * 7),
               11 + round(math.cos(math.radians(a)) * 10), 11 + round(math.sin(math.radians(a)) * 10), GOLD_D)
    s.px(9, 9, WHITE)


def r_wheel(s):
    s.ellipse(11, 11, 9, 9, INK); s.ellipse(11, 11, 8, 8, C("9b5f3a"))
    for a in range(0, 360, 45):
        s.line(11, 11, 11 + round(math.cos(math.radians(a)) * 7), 11 + round(math.sin(math.radians(a)) * 7), C("6d4227"))
    s.ellipse(11, 11, 2, 2, GOLD)


def r_skull(s):
    s.ellipse(11, 9, 8, 7, INK); s.ellipse(11, 9, 7, 6, CREAM)
    s.rect(7, 13, 15, 18, INK); s.rect(8, 13, 14, 17, CREAM)
    s.rect(8, 9, 10, 11, INK); s.rect(12, 9, 14, 11, INK)
    s.px(11, 13, INK); s.px(9, 16, INK); s.px(11, 16, INK); s.px(13, 16, INK)


def r_ring(s):
    s.ellipse(11, 14, 7, 7, INK); s.ellipse(11, 14, 5, 5, (0, 0, 0, 0))
    s.d.arc([4, 7, 18, 21], 0, 360, fill=GOLD, width=2)
    s.poly([(11, 1), (15, 6), (11, 9), (7, 6)], C("8fe8ff"))
    s.px(10, 4, WHITE)


def r_potion(s):
    s.rect(8, 2, 14, 6, INK); s.rect(9, 2, 13, 5, C("c9b083"))
    s.ellipse(11, 14, 7, 7, INK); s.ellipse(11, 14, 6, 6, C("e0524f"))
    s.rect(9, 10, 13, 16, C("ff8f7a")); s.ellipse(9, 12, 3, 4, C("ffb0a0"))
    s.rect(8, 6, 14, 9, C("e0524f"))


def r_scale(s):
    s.line(11, 2, 11, 19, INK, 2)
    s.line(3, 7, 19, 7, INK, 2)
    s.d.arc([1, 6, 9, 14], 0, 180, fill=GOLD, width=2)
    s.d.arc([13, 6, 21, 14], 0, 180, fill=GOLD, width=2)
    s.rect(6, 18, 16, 20, GOLD_D)


def r_leaf(s):
    s.poly([(4, 19), (6, 8), (16, 3), (19, 10), (12, 19)], INK)
    s.poly([(6, 17), (8, 9), (15, 5), (17, 10), (12, 17)], C("7ee06a"))
    s.line(7, 17, 15, 6, C("2f7a3a"))
    s.px(12, 8, C("d8ffb0"))


RELICS = {"r_heart": r_heart, "r_sword": r_sword, "r_star": r_star, "r_feather": r_feather,
          "r_crystal": r_crystal, "r_bomb": r_bomb, "r_eye": r_eye, "r_clover": r_clover,
          "r_bell": r_bell, "r_book": r_book, "r_key": r_key, "r_horn": r_horn,
          "r_hourglass": r_hourglass, "r_compass": r_compass, "r_moon": r_moon, "r_sun": r_sun,
          "r_wheel": r_wheel, "r_skull": r_skull, "r_ring": r_ring, "r_potion": r_potion,
          "r_scale": r_scale, "r_leaf": r_leaf, "r_anchor": ico_anchor, "r_coin": ico_coin,
          "r_seal": ico_seal, "r_anvil": ico_anvil, "r_grail": ico_grail, "r_tempest": ico_tempest,
          "r_sand": ico_sand, "r_spectrum": ico_spectrum}


# ---------------------------------------------------------------- 지도 노드 아이콘
def n_battle(s):
    for a, b in (((5, 23), (23, 5)), ((5, 5), (23, 23))):
        s.line(a[0], a[1], b[0], b[1], INK, 5)
        s.line(a[0], a[1], b[0], b[1], C("cfd6e6"), 3)
    s.rect(10, 2, 18, 5, GOLD_D); s.rect(10, 23, 18, 26, GOLD_D)
    s.rect(11, 3, 17, 4, GOLD)


def n_elite(s):
    s.ellipse(14, 13, 9, 8, INK); s.ellipse(14, 13, 8, 7, CREAM)
    s.rect(9, 18, 19, 24, INK); s.rect(10, 18, 18, 23, CREAM)
    s.rect(10, 11, 12, 15, INK); s.rect(16, 11, 18, 15, INK)
    s.px(14, 17, INK)
    for x in (11, 14, 17): s.rect(x, 20, x, 22, INK)
    s.poly([(5, 7), (2, 1), (8, 7)], C("ff6a5a")); s.poly([(23, 7), (26, 1), (20, 7)], C("ff6a5a"))


def n_shop(s):
    s.ellipse(14, 17, 10, 9, INK); s.ellipse(14, 17, 9, 8, C("b5794b"))
    s.poly([(9, 9), (10, 3), (14, 6), (18, 3), (19, 9)], INK)
    s.poly([(10, 8), (11, 4), (14, 7), (17, 4), (18, 8)], C("d8a15c"))
    s.ellipse(14, 18, 5, 5, GOLD); s.ellipse(14, 18, 3, 3, GOLD_D)
    s.rect(13, 15, 15, 21, GOLD_D)


def n_camp(s):
    s.line(3, 24, 25, 24, C("6d4227"), 4)
    s.line(5, 21, 23, 26, C("8a5a34"), 3)
    s.poly([(14, 3), (21, 14), (18, 22), (10, 22), (7, 14)], INK)
    s.poly([(14, 5), (19, 14), (17, 21), (11, 21), (9, 14)], C("ff7a2a"))
    s.poly([(14, 10), (17, 15), (16, 20), (12, 20), (11, 15)], C("ffcf4d"))
    s.px(14, 16, WHITE)


def n_event(s):
    s.rect(4, 3, 24, 25, INK); s.rect(5, 4, 23, 24, CREAM)
    s.rect(5, 4, 23, 7, C("c9b083"))
    s.rect(8, 10, 20, 11, C("c9b083")); s.rect(8, 21, 20, 22, C("c9b083"))
    # ?
    s.rect(12, 13, 16, 15, C("4a3a8a"))
    s.rect(15, 15, 17, 17, C("4a3a8a")); s.rect(13, 17, 15, 18, C("4a3a8a"))
    s.rect(14, 19, 15, 20, C("4a3a8a"))


def n_treasure(s):
    s.rect(3, 12, 25, 25, INK); s.rect(4, 13, 24, 24, C("9b5f3a"))
    s.rect(3, 7, 25, 14, INK); s.rect(4, 8, 24, 13, C("b5794b"))
    s.rect(3, 12, 25, 14, GOLD_D); s.rect(11, 10, 17, 19, GOLD)
    s.rect(13, 13, 15, 16, INK)
    s.rect(4, 8, 24, 10, C("d8a15c"))


def n_boss(s):
    s.poly([(2, 10), (6, 22), (22, 22), (26, 10), (20, 15), (14, 4), (8, 15)], INK)
    s.poly([(3, 11), (7, 21), (21, 21), (25, 11), (19, 16), (14, 6), (9, 16)], GOLD)
    s.rect(6, 21, 22, 25, INK); s.rect(7, 21, 21, 24, GOLD_D)
    s.px(14, 12, C("ff6a8a")); s.px(9, 18, WHITE); s.px(19, 18, WHITE)


NODES = {"n_battle": n_battle, "n_elite": n_elite, "n_shop": n_shop, "n_camp": n_camp,
         "n_event": n_event, "n_treasure": n_treasure, "n_boss": n_boss}


# ---------------------------------------------------------------- 상점 상인
def shop_merchant(s):
    """유령 상인 — 보랏빛 로브, 빛나는 눈, 랜턴과 동전 주머니"""
    robe = C("4b3a78"); robe_l = C("6f58b0"); robe_d = C("2f2452")
    s.poly([(22, 10), (33, 16), (37, 40), (41, 54), (3, 54), (7, 40), (11, 16)], INK)
    s.poly([(22, 12), (31, 17), (35, 40), (38, 52), (6, 52), (9, 40), (13, 17)], robe)
    s.poly([(22, 12), (31, 17), (33, 36), (22, 42), (11, 36), (13, 17)], robe_l)
    for x in (16, 22, 28):
        s.line(x, 32, x + (x - 22) // 3, 52, robe_d)
    # 후드
    s.ellipse(22, 18, 12, 12, INK)
    s.ellipse(22, 18, 10, 10, robe_l)
    s.ellipse(22, 22, 8, 8, C("140f22"))
    # 빛나는 눈
    s.rect(17, 21, 20, 24, C("7ff0ff")); s.rect(24, 21, 27, 24, C("7ff0ff"))
    s.px(18, 22, WHITE); s.px(25, 22, WHITE)
    # 수염 연기
    s.ellipse(22, 31, 6, 3, C("bff4ff"))
    # 왼팔 + 랜턴
    s.poly([(11, 30), (5, 40), (8, 42), (14, 32)], INK)
    s.poly([(12, 30), (7, 39), (9, 40), (14, 32)], robe)
    s.line(6, 40, 6, 45, C("6d4227"))
    s.rect(3, 44, 9, 50, INK); s.rect(4, 45, 8, 49, GOLD)
    s.px(6, 47, C("fff6d0"))
    # 오른손: 동전 주머니
    s.ellipse(33, 41, 6, 5, INK); s.ellipse(33, 41, 5, 4, C("b5794b"))
    s.px(31, 39, GOLD); s.px(35, 40, GOLD)
    # 후드 장식
    s.px(22, 7, GOLD); s.px(21, 9, GOLD_D); s.px(23, 9, GOLD_D)



# ---------------------------------------------------------------- backgrounds
BAYER4 = ((0, 8, 2, 10), (12, 4, 14, 6), (3, 11, 1, 9), (15, 7, 13, 5))


def blend(c1, c2, t):
    return (int(c1[0] + (c2[0] - c1[0]) * t), int(c1[1] + (c2[1] - c1[1]) * t),
            int(c1[2] + (c2[2] - c1[2]) * t), int(c1[3] + (c2[3] - c1[3]) * t) if len(c1) > 3 else 255)


def vgrad(s, stops, x0=0, y0=0, x1=None, y1=None):
    x1 = s.w if x1 is None else x1
    y1 = s.h if y1 is None else y1
    n = len(stops) - 1
    for y in range(y0, y1):
        pos = (y - y0) / max(1, y1 - y0 - 1) * n
        i = min(n - 1, int(pos)); f = pos - i
        for x in range(x0, x1):
            th = BAYER4[y % 4][x % 4] / 16
            s.px(x, y, stops[i + 1] if f > th else stops[i])


def bricks(s, x0, y0, x1, y1, pal, bw=18, bh=9, seed=1, mortar=None):
    rnd = random.Random(seed)
    mortar = mortar or pal[0]
    row = 0
    y = y0
    while y < y1:
        off = (bw // 2) * (row % 2)
        x = x0 - off
        while x < x1:
            bx0, bx1 = max(x0, x), min(x1, x + bw - 1)
            by0, by1 = y, min(y1, y + bh - 1)
            if bx1 > bx0 and by1 > by0:
                c = pal[rnd.randrange(1, len(pal))]
                s.rect(bx0, by0, bx1, by1, c)
                s.rect(bx0, by0, bx1, by0, pal[min(len(pal) - 1, pal.index(c) + 1)] if c in pal and pal.index(c) + 1 < len(pal) else c)
                s.rect(bx0, by1, bx1, by1, mortar)
                s.rect(bx0, by0, bx0, by1, mortar)
            x += bw
        y += bh
        row += 1
    # cracks
    for i in range(max(2, (x1 - x0) // 90)):
        cx, cy = rnd.randrange(x0, x1), rnd.randrange(y0, y1)
        for j in range(rnd.randrange(3, 8)):
            cy += 1; cx += rnd.choice((-1, 0, 0, 1))
            s.px(cx, cy, mortar)


def torch(s, x, y, flame=(255, 170, 60, 255)):
    s.rect(x - 2, y, x + 2, y + 9, C("4a2c1b"))
    s.rect(x - 3, y - 2, x + 3, y + 1, C("6d4227"))
    s.ellipse(x, y - 6, 4, 6, (255, 120, 40, 255))
    s.ellipse(x, y - 6, 2, 4, (255, 210, 90, 255))
    s.ellipse(x, y - 7, 1, 2, WHITE)
    for yy in range(y - 18, y + 4):
        for xx in range(x - 14, x + 15):
            d = math.hypot(xx - x, (yy - y + 5) * 1.4)
            if d < 14 and ((xx + yy) % 3 == 0):
                if 0 <= xx < s.w and 0 <= yy < s.h:
                    a = int(90 * (1 - d / 14))
                    s.img.putpixel((xx, yy), blend(flame, (0, 0, 0, 0), 0.55 - a / 400))


def cobbles(s, x0, y0, x1, y1, pal, seed=3, cw=12, ch=8):
    rnd = random.Random(seed)
    y = y0
    r = 0
    while y < y1:
        x = x0 - (cw // 2) * (r % 2)
        while x < x1:
            w = cw + rnd.randrange(-2, 3); h = ch + rnd.randrange(-1, 2)
            c = pal[rnd.randrange(len(pal))]
            s.rect(max(x0, x), y, min(x1, x + w - 2), min(y1, y + h - 2), c)
            s.rect(max(x0, x), y, min(x1, x + w - 2), y, blend(c, WHITE, 0.18) if len(c) > 3 else c)
            x += w + 1
        y += ch + 1
        r += 1


def crystal_cluster(s, x, base, hh, wd, hue, seed=0):
    rnd = random.Random(seed)
    n = rnd.randrange(3, 6)
    for i in range(n):
        ox = rnd.randrange(-wd // 2, wd // 2)
        h2 = int(hh * (0.45 + rnd.random() * 0.65)); w2 = max(3, int(wd * (0.18 + rnd.random() * 0.2)))
        tip = base - h2
        col = hue[rnd.randrange(len(hue))]
        s.poly([(x + ox - w2, base), (x + ox, tip), (x + ox + w2, base)], (20, 16, 40, 255))
        s.poly([(x + ox - w2 + 1, base - 1), (x + ox, tip + 2), (x + ox + 1, base - 1)], col)
        s.poly([(x + ox, tip + 2), (x + ox + 1, base - 1), (x + ox + w2 - 1, base - 1)], blend(col, INK, 0.35))
        s.px(x + ox, tip + 3, WHITE)
    # glow at base
    for yy in range(base - 8, base + 4):
        for xx in range(x - wd, x + wd):
            if (xx + yy) % 4 == 0 and 0 <= xx < s.w and 0 <= yy < s.h:
                s.img.putpixel((xx, yy), (150, 240, 255, 40))


def bg_cave(s):
    """수정 동굴 — 푸른 벽돌 동굴 벽 + 수정 군집"""
    wall = [(20, 20, 46, 255), (28, 30, 62, 255), (34, 38, 74, 255), (40, 46, 86, 255)]
    vgrad(s, [(14, 14, 36, 255), (22, 24, 54, 255), (30, 34, 68, 255)], 0, 0, s.w, int(s.h * 0.72))
    bricks(s, -6, 0, s.w + 6, int(s.h * 0.72), wall, bw=22, bh=11, seed=5)
    # ceiling stalactites
    rnd = random.Random(8)
    for i in range(14):
        x = rnd.randrange(0, s.w); hh = rnd.randrange(14, 46); wd = rnd.randrange(4, 11)
        s.poly([(x - wd, 0), (x, hh), (x + wd, 0)], (16, 16, 38, 255))
        s.poly([(x - wd + 2, 0), (x, hh - 5), (x, 0)], (28, 30, 60, 255))
    # floor
    cobbles(s, 0, int(s.h * 0.72), s.w, s.h, [(30, 34, 70, 255), (36, 42, 82, 255), (44, 52, 96, 255)], seed=9, cw=16, ch=9)
    # crystal clusters
    for x, hh, wd in ((30, 80, 46), (105, 56, 34), (250, 92, 50), (330, 60, 36), (400, 44, 26), (520, 76, 42), (630, 62, 34), (700, 90, 48)):
        crystal_cluster(s, x, int(s.h * 0.78), hh, wd, [(70, 140, 200, 255), (90, 190, 230, 255), (140, 230, 250, 255)], seed=x)
    # torches
    for x in (150, 470, 660):
        torch(s, x, 26, (120, 220, 255, 255))
    # side darkening
    for x in range(0, s.w):
        edge = min(x, s.w - 1 - x)
        if edge < 40:
            a = int(90 * (1 - edge / 40))
            for y in range(s.h):
                c = s.img.getpixel((x, y))
                s.img.putpixel((x, y), blend(c, (8, 8, 20, 255), a / 130))


def bg_clock(s):
    """시계탑 유적 — 따뜻한 벽돌 벽 + 거대 톱니"""
    wall = [(46, 32, 26, 255), (58, 40, 30, 255), (68, 48, 34, 255), (78, 56, 38, 255)]
    vgrad(s, [(34, 22, 20, 255), (48, 32, 26, 255), (60, 42, 30, 255)], 0, 0, s.w, int(s.h * 0.74))
    bricks(s, -6, 0, s.w + 6, int(s.h * 0.74), wall, bw=20, bh=10, seed=12)
    # arched windows with night sky
    for x in (90, 360, 630):
        s.ellipse(x, 40, 34, 42, (20, 16, 30, 255))
        s.ellipse(x, 44, 29, 37, (26, 24, 54, 255))
        s.ellipse(x, 48, 22, 30, (38, 40, 84, 255))
        s.rect(x - 30, 74, x + 30, 104, (20, 16, 30, 255))
        s.rect(x - 28, 76, x + 28, 102, (30, 30, 66, 255))
        s.px(x - 8, 38, (230, 240, 255, 255)); s.px(x + 12, 30, (200, 220, 255, 255))
        # grille
        for i in range(-2, 3):
            s.line(x + i * 12, 16, x + i * 12, 100, (48, 36, 28, 255))
    # gear window
    gx, gy, r = 240, 96, 58
    s.ellipse(gx, gy, r + 10, r + 10, (30, 20, 16, 255))
    s.ellipse(gx, gy, r + 4, r + 4, (74, 52, 30, 255))
    s.ellipse(gx, gy, r - 4, r - 4, (40, 28, 22, 255))
    for i in range(12):
        a = i / 12 * math.tau
        xx = gx + math.cos(a) * (r + 6); yy = gy + math.sin(a) * (r + 6)
        s.rect(int(xx) - 5, int(yy) - 5, int(xx) + 5, int(yy) + 5, (74, 52, 30, 255))
    for i in range(8):
        a = i / 8 * math.tau
        s.line(gx, gy, gx + math.cos(a) * (r - 8), gy + math.sin(a) * (r - 8), (58, 40, 28, 255), 3)
    s.ellipse(gx, gy, 12, 12, (96, 70, 38, 255)); s.ellipse(gx, gy, 6, 6, (30, 20, 16, 255))
    # floor
    cobbles(s, 0, int(s.h * 0.74), s.w, s.h, [(48, 34, 26, 255), (58, 42, 30, 255), (68, 50, 36, 255)], seed=4, cw=18, ch=10)
    # chains
    rnd = random.Random(14)
    for x in (30, 180, 470, 690):
        for y in range(0, rnd.randrange(50, 140), 7):
            s.rect(x, y, x + 3, y + 4, (86, 64, 38, 255)); s.rect(x + 1, y + 1, x + 2, y + 2, (44, 32, 22, 255))
    for x in (140, 520):
        torch(s, x, 30, (255, 190, 90, 255))
    for x in range(0, s.w):
        edge = min(x, s.w - 1 - x)
        if edge < 40:
            a = int(90 * (1 - edge / 40))
            for y in range(s.h):
                c = s.img.getpixel((x, y))
                s.img.putpixel((x, y), blend(c, (16, 10, 8, 255), a / 130))


def bg_forge(s):
    """심연 용광로 — 검붉은 벽돌 + 용암"""
    wall = [(42, 20, 24, 255), (54, 26, 28, 255), (64, 32, 32, 255), (74, 38, 36, 255)]
    vgrad(s, [(26, 12, 18, 255), (40, 18, 24, 255), (56, 26, 28, 255)], 0, 0, s.w, int(s.h * 0.72))
    bricks(s, -6, 0, s.w + 6, int(s.h * 0.72), wall, bw=22, bh=11, seed=21)
    # lava cracks on wall
    rnd = random.Random(31)
    for i in range(9):
        x = rnd.randrange(0, s.w); y = rnd.randrange(10, int(s.h * 0.6))
        for j in range(rnd.randrange(8, 22)):
            s.px(x, y, (255, 120, 40, 255)); s.px(x + 1, y, (200, 60, 20, 255))
            x += rnd.choice((-1, 0, 1)); y += rnd.choice((0, 1))
    # huge furnace mouths
    for x in (110, 360, 610):
        s.ellipse(x, 80, 46, 40, (20, 8, 12, 255))
        s.ellipse(x, 84, 36, 30, (60, 18, 16, 255))
        s.ellipse(x, 88, 26, 22, (255, 100, 30, 255))
        s.ellipse(x, 92, 16, 14, (255, 200, 80, 255))
        for i in range(6):
            s.px(x - 20 + i * 8, 100 + (i % 2) * 5, (255, 240, 180, 255))
    # lava river
    top = int(s.h * 0.74)
    for x in range(s.w):
        yy = top + int(math.sin(x * 0.035) * 4)
        for y in range(yy, s.h):
            t = (y - yy) / max(1, s.h - yy)
            c = (int(150 + 80 * t), int(30 + 60 * t), int(16 + 10 * t), 255)
            s.px(x, y, c)
        s.rect(x, yy, x, yy + 1, (255, 220, 120, 255))
        s.rect(x, yy + 2, x, yy + 4, (255, 140, 50, 255))
    for i in range(60):
        x = rnd.randrange(s.w); y = rnd.randrange(top + 8, s.h)
        s.px(x, y, (255, 240, 160, 200))
    # anvils / pillars
    for x in (40, 260, 500, 700):
        s.rect(x - 7, 46, x + 7, top, (24, 10, 14, 255))
        s.rect(x - 13, 42, x + 13, 52, (36, 16, 20, 255))
        s.rect(x - 13, 42, x + 13, 45, (60, 28, 28, 255))
    for x in (190, 460):
        torch(s, x, 34, (255, 150, 60, 255))
    for x in range(0, s.w):
        edge = min(x, s.w - 1 - x)
        if edge < 40:
            a = int(90 * (1 - edge / 40))
            for y in range(s.h):
                c = s.img.getpixel((x, y))
                s.img.putpixel((x, y), blend(c, (14, 6, 10, 255), a / 130))


def bg_title(s):
    """타이틀 — 별빛 페그 보드 위로 구슬이 날아가는 장면"""
    w, h = s.w, s.h
    vgrad(s, [(9, 9, 28, 255), (17, 17, 44, 255), (28, 24, 58, 255)], 0, 0, w, h)
    rnd = random.Random(21)
    for i in range(220):
        x, y = rnd.randrange(w), rnd.randrange(int(h * 0.8))
        b = rnd.randrange(110, 245)
        s.px(x, y, (b, b, min(255, b + 30), rnd.randrange(90, 220)))
    # 먼 던전 실루엣
    s.ellipse(w // 2, int(h * 0.40), 170, 190, (22, 20, 48, 255))
    s.rect(w // 2 - 135, int(h * 0.40), w // 2 + 135, int(h * 0.8), (22, 20, 48, 255))
    s.ellipse(w // 2, int(h * 0.42), 128, 150, (30, 28, 64, 255))
    s.ellipse(w // 2, int(h * 0.44), 94, 112, (36, 34, 78, 255))
    # 벽돌 벽
    bricks(s, -4, 0, w + 4, h, [(38, 36, 64, 255), (46, 44, 76, 255), (54, 52, 88, 255), (60, 58, 96, 255)], bw=26, bh=13, seed=6)
    # 벽 위 페그 보드: 보석들
    cols = ["#7ff0ff", "#b48aff", "#ffd76a", "#ff8fc7", "#8ff2b0"]
    gi = 0
    for row in range(12):
        y = int(h * 0.20) + row * int(h * 0.058) + (row % 2) * 10
        for c in range(8):
            x = 22 + c * int(w / 7.7) + (row % 2) * 10 + rnd.randrange(-3, 4)
            if x > w - 12 or y > h - 32:
                continue
            col = cols[gi % len(cols)]; gi += 1
            r = rnd.choice((4, 5, 5, 6))
            cc = tuple(int(col[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
            # 글로우
            for yy in range(y - r * 2, y + r * 2):
                for xx in range(x - r * 2, x + r * 2):
                    if 0 <= xx < w and 0 <= yy < h and (xx + yy) % 3 == 0 and math.hypot(xx - x, yy - y) < r * 2:
                        s.img.putpixel((xx, yy), blend(s.img.getpixel((xx, yy)), cc, 0.18))
            s.poly([(x, y - r - 1), (x + r + 1, y), (x, y + r + 1), (x - r - 1, y)], (20, 16, 38, 255))
            s.poly([(x, y - r), (x + r, y), (x, y + r), (x - r, y)], cc)
            s.poly([(x, y - r), (x + r * 0.45, y), (x, y)], (255, 255, 255, 170))
    # 날아가는 구슬 궤적
    bx0, by0, bx1, by1 = w * 0.16, h * 0.80, w * 0.68, h * 0.30
    for i in range(0, 90):
        t = i / 90
        x = int(bx0 + (bx1 - bx0) * t)
        y = int(by0 + (by1 - by0) * t - math.sin(t * math.pi) * h * 0.26)
        rr = 1 + int(t * 3.4)
        a = int(40 + t * 175)
        s.ellipse(x, y, rr, rr, (200, 245, 255, a))
        if i % 5 == 0:
            s.px(x + rnd.randrange(-7, 8), y + rnd.randrange(-7, 8), (255, 255, 255, 170))
    # 구슬
    for rr, cc in ((26, (110, 200, 255, 45)), (18, (140, 220, 255, 120)), (12, (200, 245, 255, 255)), (6, (255, 255, 255, 255))):
        s.ellipse(int(bx1), int(by1), rr, rr, cc)
    for i in range(10):
        ang = i / 10 * math.tau
        for rr in range(18, 34, 3):
            s.px(int(bx1 + math.cos(ang) * rr), int(by1 + math.sin(ang) * rr), (180, 240, 255, 120))
    for i in range(26):
        ang = rnd.random() * math.tau; rr = rnd.randrange(16, 38)
        x = int(bx1 + math.cos(ang) * rr); y = int(by1 + math.sin(ang) * rr)
        s.px(x, y, (255, 245, 190, rnd.randrange(120, 230)))
    # 바닥
    cobbles(s, 0, int(h * 0.86), w, h, [(30, 30, 54, 255), (38, 38, 66, 255), (46, 46, 78, 255)], seed=4, cw=22, ch=10)
    # 상/하단 어둡게
    for y in range(0, int(h * 0.30)):
        for x in range(w):
            c = s.img.getpixel((x, y))
            s.img.putpixel((x, y), blend(c, (8, 6, 20, 255), 0.35 * (1 - y / (h * 0.30))))
    for y in range(int(h * 0.78), h):
        for x in range(w):
            c = s.img.getpixel((x, y))
            s.img.putpixel((x, y), blend(c, (8, 6, 20, 255), 0.3 * ((y - h * 0.78) / (h * 0.22))))


def bg_map(s):
    """지도 배경 — 어두운 석벽 위에 빛나는 룬"""
    vgrad(s, [(14, 14, 34, 255), (24, 22, 50, 255)], 0, 0, s.w, s.h)
    bricks(s, 0, 0, s.w, s.h, [(24, 24, 50, 255), (32, 32, 62, 255), (38, 38, 70, 255)], bw=24, bh=12, seed=2)
    rnd = random.Random(5)
    for i in range(70):
        x, y = rnd.randrange(s.w), rnd.randrange(s.h)
        s.px(x, y, (120, 200, 255, rnd.randrange(20, 70)))
    for i in range(40):
        x, y = rnd.randrange(s.w), rnd.randrange(s.h)
        s.rect(x, y, x + 2, y + 2, (100, 160, 255, 40))


def bg_shop(s):
    """상점 — 나무 선반과 병들"""
    vgrad(s, [(60, 38, 28, 255), (78, 50, 34, 255)], 0, 0, s.w, s.h)
    bricks(s, 0, 0, s.w, s.h, [(64, 42, 30, 255), (72, 48, 34, 255), (82, 56, 38, 255)], bw=26, bh=13, seed=9)
    # wood counters
    for y in (int(s.h * 0.3), int(s.h * 0.58), int(s.h * 0.86)):
        s.rect(0, y, s.w, y + 10, (46, 28, 20, 255))
        s.rect(0, y, s.w, y + 3, (120, 78, 46, 255))
    rnd = random.Random(9)
    for i in range(90):
        x = rnd.randrange(s.w)
        y = rnd.choice([int(s.h * 0.3) - 16, int(s.h * 0.58) - 16, int(s.h * 0.86) - 16])
        c = rnd.choice([(120, 230, 200), (255, 190, 90), (170, 130, 255), (255, 120, 130), (140, 220, 120)])
        s.rect(x, y, x + 7, y + 14, (20, 12, 10, 255))
        s.rect(x + 1, y + 1, x + 6, y + 13, (c[0], c[1], c[2], 255))
        s.rect(x + 2, y + 2, x + 3, y + 6, (255, 255, 255, 160))
    # hanging lamp glow
    for cx in (120, 360, 600):
        for r in range(46, 0, -4):
            for y in range(0, 60):
                pass
        s.ellipse(cx, 26, 10, 10, (255, 220, 120, 255))
        s.rect(cx - 1, 0, cx + 1, 20, (60, 40, 24, 255))


def bg_library(s):
    """무너진 도서관 — 책장과 촛불"""
    vgrad(s, [(22, 16, 32, 255), (38, 26, 44, 255)], 0, 0, s.w, s.h)
    rnd = random.Random(41)
    # 책장 세 개
    for bx in (4, 126, 248):
        s.rect(bx, 6, bx + 108, s.h - 12, (42, 28, 24, 255))
        s.rect(bx + 4, 10, bx + 104, s.h - 16, (24, 15, 16, 255))
        for row in range(4):
            y = 16 + row * 30
            s.rect(bx + 4, y, bx + 104, y + 3, (92, 62, 38, 255))
            x = bx + 7
            while x < bx + 100:
                w = rnd.randrange(4, 8)
                h = rnd.randrange(14, 23)
                c = rnd.choice([(140, 62, 62), (62, 96, 140), (120, 108, 62), (86, 62, 130), (62, 120, 96)])
                s.rect(x, y + 3 + (24 - h), x + w, y + 25, (c[0], c[1], c[2], 255))
                s.rect(x, y + 3 + (24 - h), x + w, y + 5 + (24 - h), (min(255, c[0] + 50), min(255, c[1] + 50), min(255, c[2] + 50), 255))
                x += w + 1
    # 쓰러진 책장과 책더미
    s.poly([(150, 60), (250, 96), (236, 118), (128, 88)], (36, 24, 20, 255))
    s.poly([(150, 62), (250, 98), (238, 114), (132, 84)], (58, 38, 28, 255))
    for i in range(16):
        x = rnd.randrange(120, 280); y = rnd.randrange(100, s.h - 6)
        s.rect(x, y, x + rnd.randrange(8, 16), y + 4, rnd.choice([(150, 70, 70), (80, 120, 160), (160, 140, 80)]))
    # 촛불
    for x in (60, 200, 330):
        s.rect(x - 2, 70, x + 2, 92, (200, 190, 160, 255))
        s.ellipse(x, 64, 5, 8, (255, 200, 90, 255))
        s.ellipse(x, 63, 3, 5, (255, 240, 170, 255))
    for x in range(s.w):
        edge = min(x, s.w - 1 - x)
        if edge < 34:
            a = int(110 * (1 - edge / 34))
            for y in range(s.h):
                s.img.putpixel((x, y), blend(s.img.getpixel((x, y)), (10, 6, 12, 255), a / 150))


def bg_lake(s):
    """별빛 호수 — 밤하늘과 반짝이는 물"""
    w, h = s.w, s.h
    horizon = int(h * 0.46)
    vgrad(s, [(8, 10, 30, 255), (18, 22, 52, 255), (32, 36, 76, 255)], 0, 0, w, horizon)
    rnd = random.Random(77)
    for i in range(90):
        x = rnd.randrange(w); y = rnd.randrange(0, horizon - 6)
        b = rnd.randrange(150, 255)
        s.px(x, y, (b, b, min(255, b + 30), 255))
    # 달
    s.ellipse(int(w * 0.72), int(h * 0.18), 22, 22, (255, 246, 200, 80))
    s.ellipse(int(w * 0.72), int(h * 0.18), 16, 16, (255, 250, 220, 255))
    s.ellipse(int(w * 0.72) - 5, int(h * 0.18) - 4, 4, 4, (235, 228, 190, 255))
    # 먼 산 실루엣
    for i in range(5):
        x = i * 80 - 20
        s.poly([(x, horizon), (x + 50, horizon - rnd.randrange(18, 42)), (x + 100, horizon)], (16, 22, 40, 255))
    # 물
    for y in range(horizon, h):
        t = (y - horizon) / max(1, h - horizon)
        c = (int(14 + 22 * t), int(28 + 34 * t), int(64 + 40 * t), 255)
        s.rect(0, y, w, y, c)
    # 별 반사
    for i in range(70):
        x = rnd.randrange(w); y = rnd.randrange(horizon + 4, h)
        c = rnd.choice([(180, 230, 255), (255, 246, 190), (150, 200, 255)])
        ln = rnd.randrange(2, 6)
        s.rect(x, y, x + ln, y, (c[0], c[1], c[2], 210))
    # 달 반사
    mx = int(w * 0.72)
    for i in range(10):
        y = horizon + 4 + i * 4
        ww = 12 - i
        if ww > 0:
            s.rect(mx - ww, y, mx + ww, y, (255, 246, 200, 120))
    # 갈대
    for x in (10, 24, 38, w - 16, w - 30, w - 44):
        for i in range(22):
            s.px(x + int(math.sin(i * 0.4) * 2), h - 26 + i // 3, (26, 54, 40, 255))
        s.ellipse(x, h - 28, 3, 6, (44, 80, 56, 255))


def bg_arena(s):
    """심연의 투기장 — 관중석과 모래 원형장"""
    w, h = s.w, s.h
    vgrad(s, [(28, 10, 18, 255), (52, 20, 26, 255)], 0, 0, w, h)
    # 관중석 계단
    for i in range(4):
        y = 6 + i * 14
        s.rect(0, y, w, y + 9, (30 + i * 4, 12 + i * 2, 20 + i * 2, 255))
        rnd = random.Random(100 + i)
        for x in range(4, w - 4, 9):
            if rnd.random() < 0.7:
                s.ellipse(x, y + 5, 3, 3, (16, 8, 14, 255))
                s.ellipse(x, y + 4, 2, 2, rnd.choice([(120, 90, 90), (90, 70, 110), (140, 100, 70)]))
    # 기둥
    for x in (26, w - 26):
        s.rect(x - 7, 0, x + 7, h, (52, 34, 34, 255))
        s.rect(x - 7, 0, x + 2, h, (74, 48, 44, 255))
    # 모래바닥
    s.ellipse(w // 2, int(h * 0.86), int(w * 0.46), int(h * 0.26), (110, 78, 48, 255))
    s.ellipse(w // 2, int(h * 0.88), int(w * 0.40), int(h * 0.20), (134, 96, 58, 255))
    rnd = random.Random(55)
    for i in range(60):
        x = rnd.randrange(int(w * 0.14), int(w * 0.86)); y = rnd.randrange(int(h * 0.76), h - 2)
        s.px(x, y, rnd.choice([(96, 66, 40, 255), (150, 112, 70, 255)]))
    # 횃불
    for x in (70, w - 70):
        s.rect(x - 2, 34, x + 2, 56, (90, 60, 40, 255))
        s.ellipse(x, 28, 6, 9, (255, 140, 50, 255))
        s.ellipse(x, 27, 3, 6, (255, 220, 120, 255))
    # 깃발
    for x in (110, w - 110):
        s.line(x, 8, x, 48, (70, 50, 36, 255), 1)
        s.poly([(x, 10), (x + 18, 16), (x, 24)], (120, 40, 60, 255))


def bg_camp(s):
    """모닥불 — 밤 숲"""
    vgrad(s, [(10, 14, 32, 255), (18, 24, 46, 255)], 0, 0, s.w, s.h)
    rnd = random.Random(13)
    for i in range(180):
        s.px(rnd.randrange(s.w), rnd.randrange(int(s.h * 0.6)), (220, 230, 255, rnd.randrange(60, 200)))
    # tree silhouettes
    for i in range(9):
        x = rnd.randrange(0, s.w)
        s.poly([(x, s.h), (x + 16, int(s.h * 0.5)), (x + 32, s.h)], (12, 20, 30, 255))
        s.poly([(x + 4, int(s.h * 0.75)), (x + 16, int(s.h * 0.38)), (x + 28, int(s.h * 0.75))], (16, 26, 36, 255))
    cobbles(s, 0, int(s.h * 0.78), s.w, s.h, [(24, 30, 40, 255), (30, 38, 50, 255)], seed=7, cw=18, ch=10)
    cx = s.w // 2
    for r in range(100, 0, -5):
        for i in range(0, 260, 3):
            x = cx + int(math.cos(i / 260 * math.pi) * r)
            y = int(s.h * 0.8 + math.sin(i / 260 * math.pi) * r * 0.4)
            if 0 <= x < s.w and 0 <= y < s.h:
                s.img.putpixel((x, y), (255, 150, 60, 12))
    s.line(cx - 44, int(s.h * 0.86), cx + 44, int(s.h * 0.9) + 4, (64, 38, 24, 255), 7)
    s.line(cx + 44, int(s.h * 0.86), cx - 44, int(s.h * 0.9) + 4, (64, 38, 24, 255), 7)
    s.poly([(cx, int(s.h * 0.62)), (cx + 24, int(s.h * 0.86)), (cx, int(s.h * 0.92)), (cx - 24, int(s.h * 0.86))], (255, 120, 40, 255))
    s.poly([(cx, int(s.h * 0.7)), (cx + 13, int(s.h * 0.86)), (cx, int(s.h * 0.9)), (cx - 13, int(s.h * 0.86))], (255, 210, 90, 255))
    s.poly([(cx, int(s.h * 0.76)), (cx + 6, int(s.h * 0.86)), (cx, int(s.h * 0.88)), (cx - 6, int(s.h * 0.86))], (255, 250, 200, 255))
    for i in range(30):
        x = cx + rnd.randrange(-50, 50); y = int(s.h * 0.5) + rnd.randrange(-40, 10)
        s.px(x, y, (255, 200, 90, rnd.randrange(80, 200)))


def bg_ending(s):
    """엔딩 — 던전 위로 밝아오는 새벽"""
    vgrad(s, [(60, 50, 110, 255), (150, 100, 130, 255), (250, 170, 120, 255), (255, 220, 160, 255)], 0, 0, s.w, int(s.h * 0.72))
    # sun with dither halo
    cx, cy = s.w // 2, int(s.h * 0.55)
    for r in range(150, 0, -1):
        t = 1 - r / 150
        for i in range(0, 360, 2):
            a = math.radians(i)
            x = int(cx + math.cos(a) * r); y = int(cy + math.sin(a) * r * 0.8)
            if 0 <= x < s.w and 0 <= y < s.h:
                th = BAYER4[y % 4][x % 4] / 16
                if t > th:
                    s.px(x, y, blend((255, 200, 150, 255), (255, 250, 220, 255), t))
    s.ellipse(cx, cy, 56, 56, (255, 252, 235, 255)); s.ellipse(cx, cy, 48, 48, (255, 255, 245, 255))
    # mountains
    for i in range(7):
        x = i * s.w // 6
        s.poly([(x - 90, int(s.h * 0.78)), (x, int(s.h * 0.58) - (i % 2) * 24), (x + 100, int(s.h * 0.78))], (110, 84, 110, 255))
        s.poly([(x - 40, int(s.h * 0.78)), (x, int(s.h * 0.62)), (x + 50, int(s.h * 0.78))], (90, 68, 96, 255))
    # dungeon gate silhouette on hill
    s.ellipse(cx, int(s.h * 0.95), 300, 120, (74, 56, 84, 255))
    s.ellipse(cx, int(s.h * 0.84), 110, 90, (46, 38, 60, 255))
    for i in range(10):
        s.rect(cx - 100 + i * 20, int(s.h * 0.84), cx - 90 + i * 20, int(s.h * 0.9), (60, 48, 72, 255))
    # winding road
    for y in range(int(s.h * 0.8), s.h):
        t = (y - s.h * 0.8) / (s.h * 0.2)
        wdt = int(6 + t * 34)
        for x in range(cx - wdt, cx + wdt):
            th = BAYER4[y % 4][x % 4] / 16
            if (x - cx) ** 2 / max(1, wdt * wdt) < 1:
                s.px(x, y, (200, 176, 140, 255) if th > 0.35 else (180, 156, 124, 255))
    # sparkles
    rnd = random.Random(41)
    for i in range(80):
        x, y = rnd.randrange(s.w), rnd.randrange(int(s.h * 0.7))
        s.px(x, y, (255, 255, 220, rnd.randrange(80, 200)))


def board_tex(s, tint, kind):
    """핀볼 보드 배경 — 은은한 석판/톱니/용암 텍스처"""
    w, h = s.w, s.h
    base = tint
    vgrad(s, [blend(base, (0, 0, 0, 255), 0.25), base, blend(base, (255, 255, 255, 255), 0.08)], 0, 0, w, h)
    rnd = random.Random(int(base[0]) * 7 + int(base[2]))
    if kind == "cave":
        # crystal veins
        for i in range(7):
            x = rnd.randrange(w); y = rnd.randrange(h)
            for j in range(rnd.randrange(10, 40)):
                s.px(x, y, (90, 190, 230, 50)); s.px(x + 1, y, (60, 120, 170, 40))
                x += rnd.choice((-1, 0, 1)); y += rnd.choice((0, 1))
        for i in range(10):
            x, y = rnd.randrange(w), rnd.randrange(h)
            s.poly([(x, y - 12), (x + 6, y), (x, y + 8), (x - 6, y)], (90, 190, 230, 40))
    elif kind == "clock":
        for cx, cy, r in ((w // 2, h // 2, 120), (0, h, 90), (w, 0, 80)):
            s.ellipse(cx, cy, r, r, (255, 210, 120, 12))
            s.d.arc([cx - r, cy - r, cx + r, cy + r], 0, 360, fill=(255, 210, 120, 40), width=3)
            for i in range(12):
                a = i / 12 * math.tau
                s.rect(cx + int(math.cos(a) * r) - 3, cy + int(math.sin(a) * r) - 3,
                       cx + int(math.cos(a) * r) + 3, cy + int(math.sin(a) * r) + 3, (255, 210, 120, 30))
    else:
        for i in range(8):
            x = rnd.randrange(w); y = rnd.randrange(h)
            for j in range(rnd.randrange(8, 30)):
                s.px(x, y, (255, 120, 40, 60)); s.px(x + 1, y, (200, 60, 20, 40))
                x += rnd.choice((-1, 0, 1)); y += rnd.choice((0, 1))
    # stone plates
    for yy in range(0, h, 60):
        s.rect(0, yy, w, yy + 1, (0, 0, 0, 40))
    for xx in range(0, w, 60):
        s.rect(xx, 0, xx + 1, h, (0, 0, 0, 30))
    # corners darken
    for y in range(h):
        for x in range(w):
            d = math.hypot((x - w / 2) / w, (y - h / 2) / h)
            if d > 0.45:
                c = s.img.getpixel((x, y))
                s.img.putpixel((x, y), blend(c, (0, 0, 0, 255), min(0.5, (d - 0.45) * 0.9)))


# ---------------------------------------------------------------- maps
def make_all(only=None):
    jobs = []
    for name, fn in HEROES.items():
        jobs.append((name, lambda f=fn: (lambda s: (f(s), s.outline()))(Spr(44, 56)), 4))
    for name, fn in MONSTERS.items():
        jobs.append((name, lambda f=fn: (lambda s: (f(s), s.outline()))(Spr(36, 38)), 4))
    for name, fn in BOSSES.items():
        jobs.append((name, lambda f=fn: (lambda s: (f(s), s.outline()))(Spr(66, 62)), 3))
    for name, fn in BALL_ICONS.items():
        jobs.append((name, lambda f=fn: (lambda s: (f(s), s.outline()))(Spr(24, 24)), 4))
    for name, fn in RELICS.items():
        jobs.append((name, lambda f=fn: (lambda s: (f(s), s.outline()))(Spr(22, 22)), 4))
    # scenes
    for name, fn, size, sc in (
        ("bg_title", bg_title, (440, 880), 1),
        ("bg_map", bg_map, (960, 540), 2),
        ("bg_cave", bg_cave, (720, 300), 2),
        ("bg_clock", bg_clock, (720, 300), 2),
        ("bg_forge", bg_forge, (720, 300), 2),
        ("bg_shop", bg_shop, (720, 300), 2),
        ("bg_camp", bg_camp, (720, 300), 2),
        ("bg_ending", bg_ending, (960, 540), 2),
        ("tex_cave", lambda s: board_tex(s, (34, 34, 74)), (340, 420), 2),
        ("tex_clock", lambda s: board_tex(s, (50, 38, 30)), (340, 420), 2),
        ("tex_forge", lambda s: board_tex(s, (48, 24, 26)), (340, 420), 2),
    ):
        jobs.append((name, lambda f=fn, z=size: (lambda s: f(s))(Spr(*z)), sc))
    for name, fn, sc in jobs:
        if only and name not in only:
            continue
        s = Spr(1, 1)
        # build with the right canvas
        print("skip", name)
    # real pass below


def render(name):
    """render one asset by name"""
    if name in HEROES:
        s = Spr(44, 56); HEROES[name](s); s.outline(); s.save(name, 4, raw=True)
    elif name in MONSTERS:
        s = Spr(36, 38); MONSTERS[name](s); s.outline(); s.save(name, 4, raw=True)
    elif name in BOSSES:
        s = Spr(66, 62); BOSSES[name](s); s.outline(); s.save(name, 3, raw=True)
    elif name in BALL_ICONS:
        s = Spr(24, 24); BALL_ICONS[name](s); s.outline(); s.save(name, 4, raw=True)
    elif name in RELICS:
        s = Spr(22, 22); RELICS[name](s); s.outline(); s.save(name, 4, raw=True)
    elif name in NODES:
        s = Spr(28, 28); NODES[name](s); s.outline(); s.save(name, 4, raw=True)
    elif name == "shop_merchant":
        s = Spr(44, 56); shop_merchant(s); s.outline(); s.save(name, 3, raw=True)
    elif name == "bg_title":
        s = Spr(440, 880); bg_title(s); s.save(name, 1, q=88)
    elif name == "bg_map":
        s = Spr(480, 270); bg_map(s); s.save(name, 2, q=88)
    elif name == "bg_ending":
        s = Spr(480, 270); bg_ending(s); s.save(name, 2, q=88)
    elif name in ("bg_cave", "bg_clock", "bg_forge", "bg_shop", "bg_camp", "bg_library", "bg_lake", "bg_arena"):
        s = Spr(360, 150); globals()[name](s); s.save(name, 2, q=88)
    elif name.startswith("tex_"):
        s = Spr(340, 420); board_tex(s, {"tex_cave": (34, 34, 74), "tex_clock": (50, 38, 30), "tex_forge": (48, 24, 26)}[name], name[4:]); s.save(name, 2, q=88)
    else:
        raise SystemExit("unknown " + name)


ALL = list(HEROES) + list(MONSTERS) + list(BOSSES) + list(BALL_ICONS) + list(RELICS) + list(NODES) + \
      ["bg_title", "bg_map", "bg_cave", "bg_clock", "bg_forge", "bg_shop", "bg_camp", "bg_ending",
       "bg_library", "bg_lake", "bg_arena",
       "tex_cave", "tex_clock", "tex_forge", "shop_merchant"]

if __name__ == "__main__":
    args = sys.argv[1:]
    if not args or args == ["all"]:
        for n in ALL:
            render(n)
        print("done", len(ALL))
    else:
        for n in args:
            render(n)
        print("done", len(args))
