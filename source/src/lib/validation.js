import { CATEGORIES, SIZES } from '../constants.js';

export const MAX_QTY = 1_000_000;
export const MAX_PRICE = 10_000_000;

export const isWholeNumber = (text) => /^\d+$/.test(text.trim());
const isMoney = (text) => /^\d+(\.\d{1,2})?$/.test(text.trim());

const norm = (t) => t.trim().replace(/\s+/g, ' ').toLowerCase();

export function validateProduct(input, products, editingId, quantitySold = 0) {
    const errors = {};
    const name = input.name.trim();
    if (name.length < 2)
        errors.name = 'Enter a product name of at least 2 characters.';
    else if (name.length > 80)
        errors.name = 'Keep the name under 80 characters.';
    else if (products.some((p) => p.id !== editingId && norm(p.name) === norm(name) && p.size === input.size))
        errors.name = editingId ? 'This product is already in stock in the same size.' : 'This product is already in stock in the same size. Use Restock to add more units.';
    if (!CATEGORIES.includes(input.category))
        errors.category = 'Choose a category.';
    if (!SIZES.includes(input.size))
        errors.size = 'Choose a size.';

    if (!isWholeNumber(input.initialStock))
        errors.initialStock = 'Enter a whole number, 0 or more.';
    else if (Number(input.initialStock) > MAX_QTY)
        errors.initialStock = 'That quantity is too large.';
    else if (Number(input.initialStock) < quantitySold)
        errors.initialStock = `${quantitySold} units are already sold, so this cannot be lower than ${quantitySold}.`;

    for (const key of ['buyingPrice', 'sellingPrice']) {
        if (!isMoney(input[key]) || Number(input[key]) <= 0)
            errors[key] = 'Enter a price above 0, with up to 2 decimals.';
        else if (Number(input[key]) > MAX_PRICE)
            errors[key] = 'That price is too large.';
    }
    return errors;
}

export function validateSettings(s) {
    const errors = {};
    if (s.shopName.trim().length < 2)
        errors.shopName = 'Enter the shop name.';
    if (!isWholeNumber(s.thresholdText) || Number(s.thresholdText) < 1 || Number(s.thresholdText) > 1000)
        errors.thresholdText = 'Enter a whole number from 1 to 1000.';
    if (s.phone.trim() && !/^[+\d][\d\s-]{6,19}$/.test(s.phone.trim()))
        errors.phone = 'Use digits, spaces or dashes only.';
    return errors;
}

