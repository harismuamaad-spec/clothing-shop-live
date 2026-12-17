"""Browser test of the 14 quality-check scenarios against dist/index.html.  Run: python3 tests/e2e.py"""
import re, sys, json, pathlib
from playwright.sync_api import sync_playwright, expect

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
SHOTS = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / 'screenshots'); SHOTS.mkdir(exist_ok=True, parents=True)
errors, passed = [], []
def ok(n, text): passed.append(n); print(f'PASS {n:>2} {text}')
money = lambda s: float(re.sub(r'[^\d.]', '', s.replace('Rs', '')))

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    ctx.route(re.compile(r'https://fonts\.'), lambda r: r.abort())
    p = ctx.new_page()
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: m.type == 'error' and 'ERR_FAILED' not in m.text and errors.append(m.text))
    go = lambda h: (p.goto(URL + '#' + h), p.wait_for_selector('h1'))
    stored = lambda: json.loads(p.evaluate("localStorage.getItem('clothing-shop-data-v1')"))
    stat = lambda n: p.get_by_test_id('stat-' + n).inner_text()

    go('dashboard')
    before_rev, before_profit, before_count = money(stat('Total Sales Revenue')), money(stat('Total Profit')), int(stat('Total Products'))
    p.screenshot(path=SHOTS / 'dashboard.png', full_page=True)

    # 1
    go('inventory'); p.get_by_role('button', name='Add Product').first.click()
    d = p.get_by_role('dialog')
    d.get_by_role('button', name='Save product').click()
    expect(d.get_by_text('Choose a category.')).to_be_visible()
    def fill(vals):
        for k, v in vals.items():
            el = d.locator(f'[name={k}]')
            el.select_option(v) if k in ('category', 'size') else el.fill(v)
    fill(dict(name='QA Test Shirt', category='Shirts', size='M', initialStock='-3', buyingPrice='1000', sellingPrice='1500'))
    d.get_by_role('button', name='Save product').click()
    expect(d.get_by_text('Enter a whole number, 0 or more.')).to_be_visible()
    fill(dict(initialStock='20')); d.get_by_role('button', name='Save product').click()
    expect(p.get_by_text('QA Test Shirt added to inventory.')).to_be_visible()
    pid = [x for x in stored()['products'] if x['name'] == 'QA Test Shirt'][0]['id']
    search = p.get_by_placeholder('Search by name or ID'); search.fill(pid)
    row = p.locator(f'[data-testid=inventory-table] tr[data-id={pid}]')
    cells = lambda: row.locator('td').all_inner_texts()
    assert cells()[8] == '20' and 'OK' in cells()[11]; ok(1, f'added shirt {pid} with 20 units')

    def sell(q, double=False):
        go('sales'); p.locator('[name=product]').select_option(pid); p.locator('[name=quantity]').fill(str(q))
        p.get_by_role('button', name='Review sale').click()
        btn = p.get_by_role('dialog').get_by_role('button', name='Confirm sale')
        if double: btn.evaluate('e => { e.click(); e.click() }')
        else: btn.click()
        expect(p.get_by_role('dialog')).to_have_count(0)
    n = len(stored()['sales']); sell(5, double=True); p.wait_for_timeout(500)
    assert len(stored()['sales']) == n + 1
    go('inventory'); search = p.get_by_placeholder('Search by name or ID'); search.fill(pid)
    ok(2, 'sale of 5 recorded once, even with a double click')
    c = cells(); assert c[5] == '5' and c[8] == '15', c; ok(3, 'remaining stock is 15')
    assert money(c[9]) == 7500 and money(c[10]) == 2500, c
    go('dashboard')
    assert money(stat('Total Sales Revenue')) == before_rev + 7500 and money(stat('Total Profit')) == before_profit + 2500
    assert int(stat('Total Products')) == before_count + 1; ok(4, 'sales Rs 7,500, profit Rs 2,500, dashboard totals moved by the same')

    def edit(vals):
        go('inventory'); p.get_by_placeholder('Search by name or ID').fill(pid)
        p.get_by_role('button', name=re.compile('^Edit ')).click(); fill(vals)
        p.get_by_role('button', name='Save changes').click(); expect(p.get_by_role('dialog')).to_have_count(0)
        p.get_by_placeholder('Search by name or ID').fill(pid)
    edit(dict(initialStock='22', sellingPrice='2000'))
    c = cells(); assert c[8] == '17' and money(c[7]) == 2000; ok(5, 'edit updates remaining stock and price')
    assert money(c[9]) == 7500 and money(c[10]) == 2500
    assert stored()['sales'][-1]['sellingPriceAtSale'] == 1500; ok(14, 'old sale keeps Rs 1,500 after price change')

    # 13
    go('sales'); p.locator('[name=product]').select_option(pid); p.locator('[name=quantity]').fill('18')
    expect(p.get_by_text('Only 17 units are available.')).to_be_visible()
    expect(p.get_by_role('button', name='Review sale')).to_be_disabled()
    n = len(stored()['sales']); p.locator('[name=quantity]').press('Enter'); expect(p.get_by_role('dialog')).to_have_count(0)
    assert len(stored()['sales']) == n; ok(13, 'overselling blocked')

    sell(14)
    go('inventory'); p.get_by_placeholder('Search by name or ID').fill(pid)
    c = cells(); assert c[8] == '3' and 'Reorder' in c[11] and money(c[9]) == 7500 + 28000; ok(6, 'stock now 3, status Reorder')
    go('low-stock'); low = p.locator(f'[data-testid=low-table] tr[data-id={pid}]'); expect(low).to_contain_text('Reorder'); ok(7, 'appears in reorder list')
    sell(3); go('low-stock'); expect(low).to_contain_text('Out of Stock')
    go('sales'); assert p.locator(f'[name=product] option[value={pid}]').is_disabled(); ok(8, 'zero stock shows Out of Stock and cannot be sold')

    # 9
    go('reports'); p.get_by_role('button', name='All time').click()
    data = stored(); want = {}
    for s in data['sales']: want[s['category']] = want.get(s['category'], 0) + s['totalAmount']
    for cat, v in want.items():
        assert money(p.locator(f'[data-testid=category-table] tr[data-id="{cat}"] td').nth(4).inner_text()) == v
        expect(p.locator('[data-chart="Category revenue"] li', has_text=cat).first).to_be_visible()
    assert money(stat('Total Revenue')) == sum(want.values())
    assert stat('Total Items Sold').replace(',', '') == str(sum(s['quantity'] for s in data['sales']))
    for sel in ('svg[data-chart="Sales over time"]', 'svg[data-chart="Profit"]', '[data-chart="Category distribution"] svg'): expect(p.locator(sel)).to_be_visible()
    p.locator('svg[data-chart="Sales over time"]').hover()
    p.screenshot(path=SHOTS / 'reports.png', full_page=True)
    with p.expect_download() as dl: p.get_by_role('button', name='Export sales CSV').click()
    lines = pathlib.Path(dl.value.path()).read_bytes().decode().split('\r\n')
    assert len(lines) == len(data['sales']) + 2 and lines[-1].startswith('TOTAL'), len(lines)
    p.locator('input[type=date]').first.fill('2030-01-01'); p.locator('input[type=date]').nth(1).fill('2020-01-01')
    expect(p.get_by_text('is after the')).to_be_visible()
    ok(9, 'category figures match raw sales; charts and CSV export work')

    # 10
    go('inventory'); table = p.locator('[data-testid=inventory-table] tbody tr')
    assert table.count() == 10; p.get_by_role('button', name='Next page').click(); assert table.count() == 9
    p.get_by_label('Filter by category').select_option('Jeans'); assert table.count() == 2
    p.get_by_label('Filter by size').select_option('M'); assert table.count() == 1
    p.get_by_label('Filter by size').select_option('XS'); expect(p.get_by_text('No matching products')).to_be_visible()
    p.get_by_role('button', name='Clear filters').click()
    p.get_by_label('Filter by stock status').select_option('Out of Stock'); assert table.count() == 3
    p.get_by_label('Filter by stock status').select_option('')
    for key, idx in (('remainingStock', 8), ('quantitySold', 5), ('totalProfit', 10), ('name', 1)):
        p.get_by_label('Sort by').select_option(key)
        vals = [r[idx] for r in [table.nth(i).locator('td').all_inner_texts() for i in range(10)]]
        if key != 'name': vals = [money(v) for v in vals]
        assert vals == sorted(vals), (key, vals)
    p.get_by_placeholder('Search by name or ID').fill('kurta'); assert table.count() == 3
    go('sales'); p.get_by_placeholder('Search by product, sale ID or product ID').fill('QA Test')
    assert p.locator('[data-testid=sales-table] tbody tr').count() == 3
    p.locator('input[type=date]').nth(1).fill('2020-01-01'); expect(p.get_by_text('No sales found')).to_be_visible()
    ok(10, 'search, filters, sorting, pagination')

    snapshot = stored(); p.reload(); p.wait_for_selector('h1'); assert stored() == snapshot
    go('inventory'); p.get_by_placeholder('Search by name or ID').fill(pid); expect(row).to_contain_text('Out of Stock'); ok(11, 'data persists after reload')

    # delete, settings, reset
    p.get_by_role('button', name=re.compile('^Delete ')).click(); p.get_by_role('dialog').get_by_role('button', name='Cancel').click(); expect(row).to_be_visible()
    rev = sum(s['totalAmount'] for s in stored()['sales'])
    p.get_by_role('button', name=re.compile('^Delete ')).click(); p.get_by_role('button', name='Delete product').click(); expect(row).to_have_count(0)
    assert sum(s['totalAmount'] for s in stored()['sales']) == rev
    go('shop-settings'); p.locator('[name=thresholdText]').fill('13'); p.locator('[name=shopName]').fill('My Shop'); p.get_by_role('button', name='Save settings').click()
    go('dashboard'); assert int(stat('Low Stock Items')) > 4; expect(p.locator('aside')).to_contain_text('My Shop')
    go('shop-settings'); p.get_by_role('button', name='Clear all records').click(); p.get_by_role('button', name='Clear records').click()
    for h, t in (('inventory', 'Your inventory is empty'), ('sales', 'Use the form to record your first sale.'), ('low-stock', 'Nothing to reorder'), ('reports', 'Nothing to report'), ('dashboard', 'No sales yet')):
        go(h); expect(p.locator('main p', has_text=t).last).to_be_visible()
    go('shop-settings'); p.get_by_role('button', name='Reset demo data').click(); p.get_by_role('dialog').get_by_role('button', name='Reset data').click()
    assert len(stored()['products']) == 18
    with p.expect_download() as dl: p.get_by_role('button', name='Download backup').click()
    backup = dl.value.path(); p.locator('input[type=file]').set_input_files(backup); p.get_by_role('button', name='Replace data').click()
    p.evaluate("localStorage.setItem('clothing-shop-data-v1','{broken')"); p.reload(); expect(p.get_by_role('alert')).to_contain_text('could not be read')
    print('PASS  + delete, settings, empty states, reset, backup/restore, damaged data')
    p.evaluate('localStorage.clear()')
    for h in ('inventory', 'sales', 'low-stock', 'shop-settings'):
        go(h); p.reload(); p.wait_for_selector('h1'); p.screenshot(path=SHOTS / f'{h}.png', full_page=True)

    # 12
    for w, hgt in ((390, 844), (768, 1024), (1024, 768)):
        p.set_viewport_size({'width': w, 'height': hgt})
        for h in ('dashboard', 'inventory', 'sales', 'low-stock', 'reports', 'shop-settings'):
            go(h); p.wait_for_timeout(150)
            sw = p.evaluate('document.documentElement.scrollWidth'); assert sw <= w, (w, h, sw)
            if w == 390: p.screenshot(path=SHOTS / f'mobile-{h}.png')
    p.set_viewport_size({'width': 390, 'height': 844}); go('dashboard')
    p.get_by_role('button', name='Open menu').click(); p.get_by_role('link', name='Reports').first.click(); expect(p.locator('h1')).to_have_text('Reports and Analytics')
    p.screenshot(path=SHOTS / 'mobile-reports-full.png', full_page=True)
    ok(12, 'no sideways page scroll at 390, 768 and 1024 px; mobile menu works')
    b.close()

assert not errors, errors
print(f'{len(passed)}/14 scenarios passed, no console errors')
