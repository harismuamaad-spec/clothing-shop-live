import { saleAmount, saleProfit } from './calculations.js';
import { addDays } from './dates.js';

// name, category, size, stocked, sold, buying price, selling price
const ITEMS = [
    ['Oxford Formal Shirt', 'Shirts', 'M', 40, 27, 1450, 2290],
    ['Linen Casual Shirt', 'Shirts', 'L', 25, 22, 1700, 2750],
    ['Check Flannel Shirt', 'Shirts', 'XL', 18, 6, 1350, 1990],
    ['Cotton Chino Trousers', 'Trousers', 'L', 30, 19, 1600, 2590],
    ['Formal Dress Trousers', 'Trousers', 'M', 22, 22, 1850, 2850],
    ['Wash and Wear Kurta', 'Kurtas', 'L', 50, 38, 1550, 2650],
    ['Embroidered Festive Kurta', 'Kurtas', 'XL', 16, 13, 2800, 4800],
    ['Plain Cotton Kurta', 'Kurtas', 'S', 20, 8, 1200, 1850],
    ['Faux Leather Jacket', 'Jackets', 'L', 15, 11, 4800, 7500],
    ['Quilted Puffer Jacket', 'Jackets', 'XL', 12, 12, 4200, 6490],
    ['Crew Neck T-Shirt', 'T-Shirts', 'M', 80, 56, 550, 990],
    ['Polo T-Shirt', 'T-Shirts', 'L', 45, 29, 850, 1450],
    ['Slim Fit Blue Jeans', 'Jeans', 'M', 35, 24, 1900, 3190],
    ['Straight Fit Black Jeans', 'Jeans', 'XXL', 14, 5, 2050, 3290],
    ['Fleece Pullover Hoodie', 'Hoodies', 'L', 28, 25, 1750, 2990],
    ['Zip-Up Hoodie', 'Hoodies', 'S', 12, 4, 1900, 3150],
    ['Printed Winter Shawl', 'Other', 'Free Size', 24, 15, 900, 1750],
    ['Kids Cotton Vest Pack', 'Other', 'XS', 30, 3, 420, 560],
];

export const DEFAULT_SETTINGS = {
    shopName: 'Kamil Attire',
    currency: 'PKR',
    lowStockThreshold: 5,
    ownerName: 'Shop Owner',
    phone: '',
    address: 'Sample address (demo data)',
};

/** Demonstration data. Dates are counted back from today so that the charts always have recent activity. */
export function createDemoData(today = new Date()) {
    let state = 20260901;
    const random = () => {
        state = (state * 48271) % 2147483647;
        return state / 2147483647;
    };
    const created = addDays(today, -100).toISOString();
    const products = [];
    const drafts = [];

    ITEMS.forEach(([name, category, size, initialStock, sold, buyingPrice, sellingPrice], i) => {
        const id = `P-${String(i + 1).padStart(4, '0')}`;
        products.push({ id, name, category, size, initialStock, buyingPrice, sellingPrice, createdAt: created, updatedAt: created });
        let left = sold;
        while (left > 0) {
            const quantity = Math.min(left, 1 + Math.floor(random() * 3));
            left -= quantity;
            const daysAgo = Math.floor(random() * 90);
            const day = addDays(today, -daysAgo);
            day.setHours(10 + Math.floor(random() * 10), Math.floor(random() * 60), 0, 0);
            if (day > today)
                day.setTime(today.getTime() - Math.floor(random() * 3600000));
            // Older sales were made at a slightly lower price, to show that history keeps its own prices.
            const price = daysAgo > 60 ? Math.round((sellingPrice * 0.94) / 10) * 10 : sellingPrice;
            drafts.push({
                productId: id, productName: name, category, size, quantity,
                buyingPriceAtSale: buyingPrice, sellingPriceAtSale: price,
                totalAmount: saleAmount(price, quantity), totalProfit: saleProfit(price, buyingPrice, quantity),
                saleDate: day.toISOString(),
                // About a third of recent sales came through the online store (a fixed pattern, so the demo is always the same).
                channel: daysAgo < 75 && (i * 7 + daysAgo + quantity) % 10 < 4 ? 'online' : 'store',
            });
        }
    });

    drafts.sort((a, b) => a.saleDate.localeCompare(b.saleDate));
    const sales = drafts.map((d, i) => ({ id: `S-${String(i + 1).padStart(4, '0')}`, requestId: `demo-${i + 1}`, ...d }));
    return { version: 1, products, sales, settings: { ...DEFAULT_SETTINGS }, nextProductNo: products.length + 1, nextSaleNo: sales.length + 1, isDemo: true };
}

export const emptyData = (current) => ({
    version: 1, products: [], sales: [], settings: current.settings, nextProductNo: 1, nextSaleNo: 1, isDemo: false,
});

