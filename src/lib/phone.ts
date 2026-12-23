/** A tel: link without spaces or dashes: some phones misdial "tel:+2 011 …". */
export const telHref = (n: string) => `tel:${n.replace(/[^\d+]/g, "")}`;
