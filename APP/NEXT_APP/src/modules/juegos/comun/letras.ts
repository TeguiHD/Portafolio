/** «Ñandú» → «ñandu»: las tildes no cuentan y la ñ es otra letra. */
export const plana = (s: string) => s.toLowerCase().normalize("NFD").replace(/n\u0303/g, "ñ").replace(/[\u0300-\u036f]/g, "").normalize("NFC");
