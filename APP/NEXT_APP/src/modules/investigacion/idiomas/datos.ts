/** Lo generó scripts/estudio-idiomas/contar.mjs: no se edita a mano. */
export type Lengua = "eng" | "spa" | "por" | "cmn" | "hat" | "quz" | "ayr" | "gug" | "arn";
export type Partidor = "o200k" | "qwen" | "deepseek" | "tekken" | "xlmr";
/** Caracteres de los treinta artículos, con sus espacios. */
export const LETRAS: Record<Lengua, number> = {"eng":8247,"spa":9235,"por":8542,"cmn":2173,"hat":8173,"quz":6527,"ayr":7083,"gug":8728,"arn":7836};
/** Tokens de los treinta artículos y el rango del 95 % de la razón con el inglés, al volver a sortear los artículos. */
export const CONTEO: Record<Partidor, Record<Lengua, { tokens: number; rango: [number, number] }>> = {
    "o200k": {
        "eng": {
            "tokens": 1524,
            "rango": [
                1,
                1
            ]
        },
        "spa": {
            "tokens": 1867,
            "rango": [
                1.18,
                1.27
            ]
        },
        "por": {
            "tokens": 1759,
            "rango": [
                1.12,
                1.19
            ]
        },
        "cmn": {
            "tokens": 1710,
            "rango": [
                1.08,
                1.17
            ]
        },
        "hat": {
            "tokens": 2417,
            "rango": [
                1.5,
                1.68
            ]
        },
        "quz": {
            "tokens": 2451,
            "rango": [
                1.34,
                1.96
            ]
        },
        "ayr": {
            "tokens": 2765,
            "rango": [
                1.67,
                1.98
            ]
        },
        "gug": {
            "tokens": 3223,
            "rango": [
                1.96,
                2.27
            ]
        },
        "arn": {
            "tokens": 3264,
            "rango": [
                1.92,
                2.34
            ]
        }
    },
    "qwen": {
        "eng": {
            "tokens": 1524,
            "rango": [
                1,
                1
            ]
        },
        "spa": {
            "tokens": 2207,
            "rango": [
                1.39,
                1.5
            ]
        },
        "por": {
            "tokens": 2206,
            "rango": [
                1.4,
                1.49
            ]
        },
        "cmn": {
            "tokens": 1343,
            "rango": [
                0.85,
                0.91
            ]
        },
        "hat": {
            "tokens": 3052,
            "rango": [
                1.9,
                2.11
            ]
        },
        "quz": {
            "tokens": 2719,
            "rango": [
                1.5,
                2.17
            ]
        },
        "ayr": {
            "tokens": 3071,
            "rango": [
                1.85,
                2.19
            ]
        },
        "gug": {
            "tokens": 3672,
            "rango": [
                2.24,
                2.59
            ]
        },
        "arn": {
            "tokens": 3471,
            "rango": [
                2.04,
                2.49
            ]
        }
    },
    "deepseek": {
        "eng": {
            "tokens": 1516,
            "rango": [
                1,
                1
            ]
        },
        "spa": {
            "tokens": 2134,
            "rango": [
                1.36,
                1.46
            ]
        },
        "por": {
            "tokens": 2051,
            "rango": [
                1.31,
                1.4
            ]
        },
        "cmn": {
            "tokens": 1244,
            "rango": [
                0.79,
                0.85
            ]
        },
        "hat": {
            "tokens": 2928,
            "rango": [
                1.83,
                2.04
            ]
        },
        "quz": {
            "tokens": 2726,
            "rango": [
                1.51,
                2.18
            ]
        },
        "ayr": {
            "tokens": 3039,
            "rango": [
                1.84,
                2.19
            ]
        },
        "gug": {
            "tokens": 3616,
            "rango": [
                2.21,
                2.57
            ]
        },
        "arn": {
            "tokens": 3393,
            "rango": [
                2.01,
                2.45
            ]
        }
    },
    "tekken": {
        "eng": {
            "tokens": 1534,
            "rango": [
                1,
                1
            ]
        },
        "spa": {
            "tokens": 1958,
            "rango": [
                1.23,
                1.32
            ]
        },
        "por": {
            "tokens": 1900,
            "rango": [
                1.19,
                1.28
            ]
        },
        "cmn": {
            "tokens": 1976,
            "rango": [
                1.24,
                1.35
            ]
        },
        "hat": {
            "tokens": 2828,
            "rango": [
                1.75,
                1.94
            ]
        },
        "quz": {
            "tokens": 2637,
            "rango": [
                1.44,
                2.11
            ]
        },
        "ayr": {
            "tokens": 2976,
            "rango": [
                1.77,
                2.13
            ]
        },
        "gug": {
            "tokens": 3492,
            "rango": [
                2.11,
                2.45
            ]
        },
        "arn": {
            "tokens": 3457,
            "rango": [
                2.02,
                2.47
            ]
        }
    },
    "xlmr": {
        "eng": {
            "tokens": 1723,
            "rango": [
                1,
                1
            ]
        },
        "spa": {
            "tokens": 1938,
            "rango": [
                1.08,
                1.17
            ]
        },
        "por": {
            "tokens": 1811,
            "rango": [
                1.02,
                1.08
            ]
        },
        "cmn": {
            "tokens": 1449,
            "rango": [
                0.81,
                0.88
            ]
        },
        "hat": {
            "tokens": 2751,
            "rango": [
                1.51,
                1.7
            ]
        },
        "quz": {
            "tokens": 2502,
            "rango": [
                1.22,
                1.74
            ]
        },
        "ayr": {
            "tokens": 2754,
            "rango": [
                1.47,
                1.74
            ]
        },
        "gug": {
            "tokens": 3422,
            "rango": [
                1.84,
                2.15
            ]
        },
        "arn": {
            "tokens": 3435,
            "rango": [
                1.8,
                2.18
            ]
        }
    }
} as Record<Partidor, Record<Lengua, { tokens: number; rango: [number, number] }>>;
/** El artículo 3 en cada lengua, ya partido con o200k. Un null es un token que corta una letra por la mitad. */
export const ARTICULO_3: Record<Lengua, (string | null)[]> = {
    eng: ["Everyone"," has"," the"," right"," to"," life",","," liberty"," and"," the"," security"," of"," person","."],
    spa: ["Todo"," individuo"," tiene"," derecho"," a"," la"," vida",","," a"," la"," libertad"," y"," a"," la"," seguridad"," de"," su"," persona","."],
    por: ["Todo"," ser"," humano"," tem"," direito"," à"," vida",","," à"," liberdade"," e"," à"," segurança"," pessoal","."],
    cmn: ["人人","有","权","享","有","生命","、","自由","和","人","身","安全","。"],
    hat: ["Ch","ak"," moun"," gen"," dwa"," as"," ke"," li"," gen"," la"," vi",","," la"," lib","e","ète"," ak"," sek","irite"," pou"," tèt","-li","."],
    quz: ["Ll","apan"," run","an"," ka","usay","p","ach","apa","q"," kam","as","qa",","," mana"," pi","q","pa"," rim","ap","ayas","q","anta","q","mi"," pur","ik","unan"," ka","us","anan"," p"," '","unch","ay","k","ama","."],
    ayr: ["S","apa","qat"," ja","q","ej","h"," jan"," kh","it","irus"," aj","hs","ar","asa"," jaka","ñ","apa",","," muna","ñ","apa",","," am","uy","asi","ñ","apa",","," ja","qe"," k","ank","añ","apa"," ta","q","j","hat","asi","ñ","ap","aw","."],
    gug: ["May","ma"," tap","icha"," og","uere","ko"," derecho"," o","ik","ové","vo",","," pip","or","ú","vo"," il","ib","ert","ad"," ha"," o","jer","res","pet","á","vo"," ip","erson","a","."],
    arn: ["Kom"," ce"," mv","ley"," ñ","i"," mog","ele","a","el",","," kis","ug","v","new"," fe","lea","el"," ka"," yam","nie","gea","el","."],
};
