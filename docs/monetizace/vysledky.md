# Výsledky simulace monetizace

Vygenerováno skriptem `simulace.py` (seed 20261225, 10 000 běhů, 24 měsíců).
Hodnoty: medián (5–95 % běhů). Příjem = čistý příjem z Plus po DPH a poplatcích; výsledek = příjem z Plus minus provozní náklady podle MAU (bez trenérů, škol a reklam).

## Vstupy

| Vstup                                                       | Rozdělení                  | Střed        | Vylosovaný rozsah 5–95 % | Podklad                                          |
| ----------------------------------------------------------- | -------------------------- | ------------ | ------------------------ | ------------------------------------------------ |
| Organické nové registrace za měsíc                          | Lognormal(μ=5.04; σ=0.58)  | medián 155   | 61 – 397                 | 300–3 000 MAU v 1. roce (syntéza)                |
| Podíl uživatelů s 2+ psy                                    | Beta(13.8; 32.1)           | průměr 30 %  | 20 % – 42 %              | ČR 20 %, DE 18 %, US 31 %, klienti trenérky 40 % |
| Konverze na Plus, jeden pes                                 | Beta(3.6; 235.8)           | průměr 1,5 % | 0,5 % – 3,0 %            | freemium D35 medián 2,1 % (RevenueCat 2026)      |
| Násobek konverze pro 2+ psy                                 | Lognormal(μ=1.39; σ=0.42)  | medián 4     | 2,01 – 8,06              | odhad                                            |
| Podíl 2+ psů, kteří místo Plus založí druhý účet            | Beta(3.8; 11.5)            | průměr 25 %  | 9,6 % – 44 %             | odhad                                            |
| Podíl uživatelů, kteří chtějí sdílet                        | Beta(6.9; 27.5)            | průměr 20 %  | 9,9 % – 32 %             | 12 % MAU jsou klienti trenérů (syntéza) + rodina |
| A: podíl sdílejících, kteří kvůli tomu zaplatí              | Beta(1.7; 15.7)            | průměr 10 %  | 1,5 % – 23 %             | odhad                                            |
| A: podíl sdílejících bez Plus, kteří kvůli paywallu odejdou | Beta(2.5; 10.1)            | průměr 20 %  | 5,2 % – 40 %             | odhad; benchmark nenalezen                       |
| Unikátní diváci jednoho sdíleného odkazu                    | Lognormal(μ=1.04; σ=0.63)  | medián 2,83  | 0,99 – 7,68              | trenér, rodina, cvičák                           |
| Podíl diváků, kteří se zaregistrují                         | Beta(1.8; 43.2)            | průměr 4,0 % | 0,7 % – 9,7 %            | patička 0,5–3 %, osobní doporučení 10–25 %       |
| Další doporučení na uživatele ze sdílení                    | Lognormal(μ=-1.15; σ=1.12) | medián 0,32  | 0,05 – 2,01              | trenér doporučí klientům                         |
| Odpad nových uživatelů v 1. měsíci                          | Beta(16.8; 11.2)           | průměr 60 %  | 44 % – 75 %              | lean canvas: ≥ 40 % aktivních po 4 týdnech       |
| Měsíční odchod aktivních uživatelů Zdarma                   | Beta(5.5; 49.5)            | průměr 10 %  | 4,3 % – 17 %             | odhad                                            |
| Podíl ročních předplatných                                  | Beta(16.8; 11.2)           | průměr 60 %  | 45 % – 74 %              | syntéza                                          |
| Měsíční odchod u měsíčního Plus                             | Beta(14.1; 79.9)           | průměr 15 %  | 9,4 % – 21 %             | po roce zůstává 8–17 % (RevenueCat)              |
| Prodloužení ročního Plus                                    | Beta(10.6; 19.8)           | průměr 35 %  | 22 % – 50 %              | 1. obnovení 23–40 % (RevenueCat)                 |

## Výsledky

| Ukazatel                                | A: sdílení jen pro Plus (s patičkou) | B: sdílení zdarma (s patičkou) |
| --------------------------------------- | ------------------------------------ | ------------------------------ |
| MAU po 12 měsících                      | 477 (165 – 1 345)                    | 479 (163 – 1 366)              |
| MAU po 24 měsících                      | 623 (208 – 1 873)                    | 625 (204 – 1 917)              |
| Předplatitelé Plus po 24 měsících       | 78 (22 – 278)                        | 42 (9,94 – 162)                |
| Měsíční příjem z Plus v 24. měsíci (Kč) | 2 862 (788 – 10 086)                 | 1 535 (363 – 5 938)            |
| Uživatelé ze sdílení za 24 měsíců       | 9,14 (0,79 – 86)                     | 36 (3,73 – 287)                |
| Příjem z Plus za 24 měsíců (Kč)         | 46 602 (12 916 – 163 413)            | 25 028 (5 972 – 96 394)        |
| Výsledek za 24 měsíců (Kč)              | -70 105 (-99 841 – 14 650)           | -90 376 (-124 610 – -43 154)   |

## Srovnání B − A

- B má víc příjmu z Plus v **0,5 %** běhů; rozdíl -17 079 (-82 636 – -2 078) Kč za 24 měsíců.
- B má lepší výsledek (příjem − náklady) v **0,1 %** běhů; rozdíl -17 802 (-81 783 – -2 744) Kč.
- Rozdíl MAU po 24 měsících, B oproti A: 0,83 (-9,36 – 8,51) %.
- Podíl nových uživatelů, kteří v B přišli přes sdílený odkaz: 0,97 (0,12 – 5,74) %.
- Aby se B v mediánu vyrovnalo A v příjmu z Plus, muselo by šíření být **53×** silnější (v B by pak přes sdílení přišlo 51 % nových uživatelů).
- Ve výsledku (příjem − náklady) B nevyrovná A při žádné síle šíření: podle nákladové tabulky stojí aktivní uživatel víc, než v průměru přinese samotné Plus. Bez dalších příjmů (trenéři, školy, reklamy) je každý další uživatel Zdarma ztráta.

## Co nejvíc rozhoduje

Tornádo: medián rozdílu příjmu z Plus za 24 měsíců (B − A, Kč) v bězích, kde je vstup v dolních / horních 10 % svých hodnot. Celkový medián rozdílu: -17 079 Kč.

| Vstup                                                       | Vstup nízko | Vstup vysoko | Rozpětí |
| ----------------------------------------------------------- | ----------- | ------------ | ------- |
| A: podíl sdílejících, kteří kvůli tomu zaplatí              | -2 572      | -52 973      | 50 401  |
| Organické nové registrace za měsíc                          | -6 513      | -46 856      | 40 343  |
| Podíl uživatelů, kteří chtějí sdílet                        | -8 779      | -31 687      | 22 908  |
| Měsíční odchod u měsíčního Plus                             | -19 016     | -14 712      | 4 304   |
| Násobek konverze pro 2+ psy                                 | -15 952     | -18 347      | 2 395   |
| Podíl diváků, kteří se zaregistrují                         | -17 624     | -15 438      | 2 186   |
| Podíl ročních předplatných                                  | -15 750     | -17 805      | 2 055   |
| Unikátní diváci jednoho sdíleného odkazu                    | -17 748     | -16 307      | 1 442   |
| Podíl uživatelů s 2+ psy                                    | -18 630     | -17 312      | 1 319   |
| Odpad nových uživatelů v 1. měsíci                          | -18 382     | -17 331      | 1 051   |
| A: podíl sdílejících bez Plus, kteří kvůli paywallu odejdou | -17 892     | -17 110      | 782     |
| Prodloužení ročního Plus                                    | -17 117     | -17 633      | 517     |
| Další doporučení na uživatele ze sdílení                    | -16 523     | -16 994      | 471     |
| Měsíční odchod aktivních uživatelů Zdarma                   | -17 614     | -17 374      | 239     |
| Podíl 2+ psů, kteří místo Plus založí druhý účet            | -17 008     | -16 943      | 65      |
| Konverze na Plus, jeden pes                                 | -17 178     | -17 144      | 34      |

## Zdroje

- Podíl psovodů s 2+ psy, ČR: ~20 %: STEM/MARK 2019, via Radio Prague International, https://english.radio.cz/forty-percent-czech-households-include-dogs-8117553
- Podíl domácností s 2+ psy, Německo: 18 %: Ohr, Renate: Heimtierstudie 2025, Göttingen (data IVH/ZZF 2024), https://www.zzf.de/fileadmin/ZZF/Dokumente/Heimtiermarkt/Heimtierstudie_2025_Ohr_final.pdf
- Podíl domácností s 2+ psy, USA: 31 %: APPA 2024 Dog and Cat Report, via Pet Food Processing, https://www.petfoodprocessing.net/articles/18448-pet-owners-solidify-bond-with-four-legged-companions
- Klienti trenérky s více psy: 40 %: Rozhovor s trenérkou (tým 7), Docs/zjisteni_rozhovor.md (větev docs)
- Konverze freemium 2,1 %, roční retence měsíčních předplatných 8 %, 1. obnovení ročních 23–40 %: RevenueCat: State of Subscription Apps 2026, https://www.revenuecat.com/state-of-subscription-apps
- Roční retence měsíčních předplatných ve freemium: 17 %: RevenueCat: State of Subscription Apps 2025, https://www.revenuecat.com/pdf/state-of-subscription-apps-2025.pdf
- Registrace z patičky 0,5–3 %, z osobního doporučení 10–25 %: Native Viral Loop: Viral Loop Metrics, https://nativeviralloop.com/knowledge/viral-loop-metrics.html
- Tally: 40 % registrací z patičky „Made with Tally“: SaaS Strats newsletter, 2026, https://newsletter.saasstrats.com/p/the-powered-by-badge-that-grew-tally-to-2m-arr
- Ceny, náklady na uživatele, podíl ročních předplatných, klienti trenérů: Náklady a výnosy podle fáze (tým 7), Docs/synteza_naklady_vynosy.md (větev docs)

## Grafy

![Histogramy výsledků](vysledky.png)

![Rozdíl příjmu B − A](rozdil.png)

![Tornádo](tornado.png)
