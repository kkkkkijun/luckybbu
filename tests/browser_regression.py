"""Isolated browser regression checks. No production Firebase or family records."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
REPORT = ROOT / 'test-results'


def open_portal(page):
    if not page.locator('#view-portal').is_visible():
        page.locator('[data-action="space-back"]:visible, [data-action="go-portal"]:visible').first.click()
    page.locator('#view-portal').wait_for()


def checks(page):
    page.goto(URL + '?sync=mock')
    page.locator('#view-portal').wait_for()
    assert page.evaluate('ChecklistApp.getState().ledgerMemos.length === 0')
    assert page.evaluate("ChecklistApp.getState().dueDate === '' && ChecklistApp.getState().anniversary === ''")

    # Drive the actual UI, with only the initial synthetic data supplied via the app's public API.
    page.evaluate("""() => {
      const state = ChecklistApp.getState();
      state.birthDate = '2026-11-01';
      state.ledger = [
        {id:'fixture',date:'2026-12-20',amount:1000,cat:'식비',type:'out',text:'점검용 식비'},
        {id:'income-1',date:'2026-12-20',amount:8000,cat:'식비',type:'in',text:'점검용 식비 수입'},
        {id:'income-2',date:'2026-12-19',amount:12000,cat:'식비',type:'in',text:'추가 식비 수입'},
        {id:'income-3',date:'2026-12-18',amount:50000,cat:'용돈',type:'in',text:'점검용 용돈'}
      ];
      state.babyLog = [{id:'fixture',t:Date.parse('2026-12-20T11:20+09:00'),kind:'pee'}];
      const feeds = ['2026-12-19T08:00','2026-12-19T22:00','2026-12-20T02:00','2026-12-20T07:00','2026-12-20T10:00'];
      feeds.forEach((time,i) => state.babyLog.push({id:'feed-'+i,t:Date.parse(time+'+09:00'),kind:i%2?'breast':'formula'}));
      state.supportTracking = {leaveStart:'2026-11-01','general-1':true,'parent-2026-12':true};
      state.supports = [
        {id:'voucher',title:'첫만남이용권',stage:'birth',status:'received',amountWon:2000000,
          spends:[{id:'manual',date:'2026-12-19',amount:20000,text:'기존 직접 기록',tag:'이전 태그'}]},
        {id:'pending',title:'신청 중 점검용 바우처',stage:'birth',status:'applied',amountWon:50000},
        {id:'due',title:'신청 전 점검용 지원금',stage:'birth',status:'todo',deadline:'2026-12-27'}
      ];
      state.budgetFrom = {'2026-11': 90000};
      state.goal = {title:'점검용 목돈',target:100000,accounts:[{id:'joint',amount:1000},{id:'p1',amount:2000}]};
      ChecklistApp.applyRemote(state);
    }""")
    assert page.locator('.fa-pcard__grid > span').last.locator('b').inner_text() == '11:20'
    card = page.locator('.fa-pcard')
    assert '이도의 현황' in card.inner_text() and '참고량' not in card.inner_text()
    assert card.locator('.fa-pcard__head [aria-hidden=true]').inner_text() == '👶🏻'
    icons = card.locator('.fa-pcard__grid small svg[aria-hidden=true]')
    assert icons.count() == 3
    assert icons.nth(1).locator('circle').count() == icons.nth(2).locator('circle').count() == 1
    assert card.locator('[data-portal-elapsed]').all_inner_texts() == ['6시간 전', '4시간 40분 전']
    page.clock.fast_forward(60000)
    assert card.locator('[data-portal-elapsed]').all_inner_texts() == ['6시간 1분 전', '4시간 41분 전']
    metrics = card.locator('.fa-pcard__grid > span')
    assert metrics.count() == 3
    for width in [320, 390, 1440]:
        page.set_viewport_size({'width': width, 'height': 844})
        boxes = [metric.bounding_box() for metric in metrics.all()]
        assert boxes[0]['y'] == boxes[1]['y'] == boxes[2]['y']
        assert boxes[0]['x'] < boxes[1]['x'] < boxes[2]['x']
        assert card.evaluate('node => node.scrollWidth <= node.clientWidth')
    page.set_viewport_size({'width': 390, 'height': 844})
    page.get_by_role('button', name='이도의 현황 · 육아일지 열기').click()
    assert page.locator('#view-babylog').is_visible()
    assert page.locator('#babylog-title').evaluate('node => node === document.activeElement')
    assert page.locator('#view-feeding, [data-action=open-feeding]').count() == 0
    page.go_back()
    assert page.locator('#view-portal').is_visible()
    page.locator('[data-space=mamibag]').click()
    assert page.locator('[data-target=feeding]').count() == 0
    page.locator('[data-action=mb-open][data-target=babylog]').click()
    page.locator('[data-tab=pattern]').click()
    average = page.locator('.blp-stat').filter(has_text='평균 수유 텀')
    assert '4시간' in average.inner_text()
    assert page.locator('.blp-stat').filter(has_text='수유량').is_visible()
    page.locator('[data-range=week]').click()
    assert page.locator('[data-metric=ml]').inner_text() == '수유량'
    page.locator('[data-metric=interval]').click()
    assert page.locator('.blp-bar[title="12/20 4시간"]').count() == 1
    assert page.locator('.blp-bar[title="12/19 간격 기록 없음"]').count() == 1
    open_portal(page)

    page.locator('[data-space=ledger]').click()
    page.locator('[data-action=ledger-tab][data-tab=list]').click()
    page.locator('.ledger-stack button[data-kind=out][data-cat=식비]').click()
    assert '1건 · 1,000원' in page.locator('#ledger-list-title').inner_text()
    assert page.locator('.ledger-row').count() == 1
    assert '70,000원' in page.locator('#ledger-income-title').inner_text()
    page.locator('.ledger-stack button[data-kind=in][data-cat=식비]').click()
    assert '식비 수입 내역' in page.locator('#ledger-list-title').inner_text()
    assert '2건 · 20,000원' in page.locator('#ledger-list-title').inner_text()
    assert page.locator('.ledger-row').count() == 2
    assert page.locator('.ledger-row__amt.is-in').count() == 2
    assert page.locator('.ledger-stack button[data-kind=out][data-cat=식비]').get_attribute('aria-pressed') == 'false'
    page.get_by_role('button', name='전체 내역', exact=True).click()
    income_row = page.locator('.ledger-legend__detail[data-kind=in][data-cat=식비]')
    assert income_row.evaluate('el => el === document.activeElement')
    assert page.locator('.ledger-row').count() == 4
    page.locator('.ledger-legend__detail[data-kind=in][data-cat=용돈]').click()
    assert '1건 · 50,000원' in page.locator('#ledger-list-title').inner_text()
    page.locator('#ledger-search').fill('점검용 식비')
    assert '지출 1,000원 · 수입 8,000원' in page.locator('#lg-results h3').inner_text()
    page.locator('#ledger-search').fill('')
    assert '예산 90,000원' in page.locator('.ledger-sum').inner_text()
    page.get_by_role('button', name='식비 12월 예산 정하기', exact=True).click()
    page.locator('#cb-in').fill('0')
    page.locator('.cb-inline [type=submit]').click()
    assert '예산 0원 · 1,000원 넘었어요' in page.locator('.ledger-sum').inner_text()
    page.get_by_role('button', name='식비 12월 예산 고치기', exact=True).click()
    assert page.locator('#cb-in').input_value() == '0'
    page.locator('.cb-inline [data-action=cb-cancel]').click()
    page.get_by_text('지출이 없는 분류에 예산 추가', exact=True).click()
    page.locator('.cb-add-form select').select_option(label='간식비')
    page.locator('.cb-add-form input[name=amount]').fill('8000')
    page.locator('.cb-add-form [type=submit]').click()
    assert '예산 8,000원' in page.locator('.ledger-sum').inner_text()
    page.get_by_role('button', name='식비 12월 예산 고치기', exact=True).click()
    page.locator('#cb-in').fill('12000')
    page.locator('.cb-inline [type=submit]').click()
    assert '예산 20,000원' in page.locator('.ledger-sum').inner_text()
    page.get_by_role('button', name='식비 12월 예산 고치기', exact=True).click()
    page.locator('#cb-in').fill('0')
    page.locator('.cb-inline [type=submit]').click()
    page.locator('[data-action=ledger-tab][data-tab=report]').click()
    assert '예산 8,000원' in page.locator('.rp-head__budget').inner_text()
    page.locator('[data-action=ledger-tab][data-tab=list]').click()
    page.get_by_role('button', name='다음 달').click()
    assert '예산 8,000원' in page.locator('.ledger-sum').inner_text()
    page.get_by_role('button', name='이번 달').click()
    page.get_by_role('button', name='이전 달').click()
    assert '예산 90,000원' in page.locator('.ledger-sum').inner_text()
    page.get_by_role('button', name='이번 달').click()
    open_portal(page)

    room = page.evaluate('ChecklistSync.createRoom()')
    other = page.context.new_page()
    other.clock.install(time='2026-12-20T07:00:00Z')
    other.goto(URL + '?sync=mock&room=' + room)
    other.wait_for_function("ChecklistSync.getState().status==='online'")
    other.wait_for_function("ChecklistApp.getState().ledgerCats.some(cat => cat.name === '식비' && cat.bFrom['2026-12'] === 'zero')")
    for tab in [page, other]:
        open_portal(tab)
        tab.locator('.goal__add').click()
    page.bring_to_front()
    page.locator('#acc-amt-joint').fill('1500')
    page.locator('.goal-form__save').click()
    other.bring_to_front()
    other.evaluate('document.activeElement.blur()')
    other.wait_for_function("ChecklistApp.getState().goal.accounts[0].amount===1500")
    other.locator('#acc-amt-p1').fill('2500')
    other.locator('.goal-form__save').click()
    page.wait_for_function("ChecklistApp.getState().goal.accounts[1].amount===2500")
    assert page.evaluate('ChecklistApp.getState().goal.accounts[0].amount') == 1500
    # Linked expenses stay in the ledger and change the balance on a second device.
    for tab in (page, other):
        open_portal(tab)
    other.locator('[data-space=mamibag]').click()
    other.locator('[data-action=mb-open][data-target=supports]').click()
    assert '1,980,000원' in other.locator('#supports-overview').inner_text()
    assert 'D-7' in other.locator('#supports-overview').inner_text()
    assert other.locator('#sp-panel-funds').is_hidden()
    for width in (320, 390, 1440):
        other.set_viewport_size({'width': width, 'height': 844})
        assert other.locator('.sp-nav').evaluate('node => node.scrollWidth <= node.clientWidth')
    other.set_viewport_size({'width': 390, 'height': 844})
    other.locator('#sp-panel-overview [data-panel=monthly]').click()
    assert other.locator('[data-support-check="parent-2026-12"]').is_checked()
    other.locator('#support-leave-quick [data-support-check="leave-2026-12-01-applied"]').check()
    other.locator('#support-leave-details summary').click()
    assert other.locator('#support-leave-table [data-support-check="leave-2026-12-01-applied"]').is_checked()
    other.locator('[data-benefit-month="-1"]').click()
    assert '1개월차' in other.locator('#support-leave-quick').inner_text()
    other.locator('#sp-tab-health').click()
    assert '4~6개월' in other.locator('#support-next-checkup').inner_text()
    other.locator('#mapo-checkups summary').first.click()
    assert other.locator('[data-support-check="general-1"]').is_checked()
    other.locator('[data-support-check="general-2"]').check()
    assert '9~12개월' in other.locator('#support-next-checkup').inner_text()
    other.locator('#sp-tab-overview').click()
    other.locator('.sp-balance').click()
    assert '1,980,000원' in other.locator('.sp-bal-list').inner_text()
    other.get_by_role('button', name='전체 지원금 보기').click()
    other.get_by_role('button', name='신청함', exact=True).click()
    assert other.locator('#support-list .support').count() == 1
    other.get_by_role('button', name='전체', exact=True).click()
    other.get_by_role('searchbox', name='지원금 이름 검색').fill('첫만남 이용권')
    assert other.locator('#support-list .support').count() == 1
    voucher = other.locator('.support[data-support-id=voucher]')
    assert '1,980,000원' in voucher.locator('.sp-card-bal').inner_text()
    page.bring_to_front()
    page.locator('[data-space=ledger]').click()
    page.locator('#ledger-fab').click()
    select = page.get_by_label('사용한 지원금')
    assert select.locator('option').all_text_contents() == ['선택 안 함', '첫만남이용권']
    select.select_option('voucher')
    page.locator('#ledger-amount').fill('30000')
    page.locator('#ledger-text').fill('기저귀 구매')
    page.locator('#ledger-form [type=submit]').click()
    other.wait_for_function("ChecklistApp.getState().ledger.some(entry => entry.supportId === 'voucher')")
    assert '1,950,000원' in voucher.locator('.sp-card-bal').inner_text()
    other.bring_to_front()
    voucher.locator('[data-action=open-support]').click()
    linked = other.locator('.sp-spend__list li').filter(has_text='기저귀 구매')
    assert '가계부' in linked.inner_text() and '30,000' in linked.inner_text()
    assert linked.locator('[data-action=sp-spend-del], [data-action=sp-spend-edit]').count() == 0
    assert other.get_by_role('button', name='+ 사용 추가', exact=True).is_visible()
    manual = other.locator('.sp-spend__list li').filter(has_text='기존 직접 기록')
    form = other.locator('[data-spend-form]')
    form.get_by_label('쓴 곳').fill('새 사용 내역 초안')
    assert other.locator('.sp-tags, [data-action^=sp-tag]').count() == 0
    assert '이전 태그' not in manual.inner_text()
    form.get_by_role('button', name='계산기로 금액 계산').click()
    for key in ('3', '0', '0', '+', '2', '0', '0'):
        other.locator('.calc__panel').press(key)
    other.get_by_role('button', name='500원 넣기', exact=True).click()
    assert form.get_by_label('금액', exact=True).input_value() == '500'
    manual.get_by_role('button', name='이 사용 내역 수정').click()
    assert form.get_by_label('쓴 곳').input_value() == '기존 직접 기록'
    assert form.get_by_label('쓴 날').input_value() == '2026-12-19'
    assert form.get_by_label('금액', exact=True).input_value() == '20,000'
    form.get_by_label('금액', exact=True).fill('99999')
    form.get_by_role('button', name='취소', exact=True).click()
    assert form.get_by_label('쓴 곳').input_value() == '새 사용 내역 초안'
    assert form.get_by_label('금액', exact=True).input_value() == '500'
    assert '20,000' in manual.inner_text()
    manual.get_by_role('button', name='이 사용 내역 수정').click()
    form.get_by_label('쓴 곳').fill('수정한 직접 기록')
    form.get_by_label('쓴 날').fill('2026-12-18')
    form.get_by_role('button', name='계산기로 금액 계산').click()
    for key in ('+', '4', '0', '0', '0'):
        other.locator('.calc__panel').press(key)
    other.get_by_role('button', name='24,000원 넣기', exact=True).click()
    assert form.get_by_label('금액', exact=True).input_value() == '24,000'
    form.get_by_role('button', name='변경 저장').click()
    edited = other.locator('.sp-spend__list li').filter(has_text='수정한 직접 기록')
    assert all(text in edited.inner_text() for text in ('12/18', '24,000'))
    assert '1,946,000' in other.locator('.sp-spend__three').inner_text()
    assert form.get_by_label('쓴 곳').input_value() == '새 사용 내역 초안'
    page.wait_for_function("ChecklistApp.getState().supports.find(sp => sp.id === 'voucher').spends.some(spend => spend.id === 'manual' && spend.amount === 24000)")
    other.locator('#support-modal [data-action=modal-close]').first.click()
    page.bring_to_front()
    page.locator('.ledger-row').filter(has_text='기저귀 구매').click()
    assert select.input_value() == 'voucher'
    page.locator('#ledger-amount').fill('35000')
    page.locator('#ledger-form [type=submit]').click()
    other.wait_for_function("ChecklistApp.getState().ledger.some(entry => entry.supportId === 'voucher' && entry.amount === 35000)")
    assert '1,941,000원' in voucher.locator('.sp-card-bal').inner_text()
    page.locator('.ledger-row').filter(has_text='기저귀 구매').click()
    page.once('dialog', lambda dialog: dialog.accept())
    page.locator('[data-action=ledger-delete]').click()
    other.wait_for_function("!ChecklistApp.getState().ledger.some(entry => entry.supportId === 'voucher')")
    assert '1,976,000원' in voucher.locator('.sp-card-bal').inner_text()
    other.close()
    open_portal(page)
    page.evaluate('ChecklistSync.leaveRoom()')

    page.evaluate("""() => {
      const match = window.matchMedia;
      window.matchMedia = q => q.includes('display-mode') ? { matches: true } : match(q);
      Object.defineProperty(navigator, 'canShare', {value: () => true});
      Object.defineProperty(navigator, 'share', {configurable: true, value: () => {
        window.auditShareCancelled = true;
        return Promise.reject(new DOMException('Cancelled','AbortError'));
      }});
    }""")
    page.on('dialog', lambda dialog: dialog.accept())
    page.locator('#view-portal .portal__settings').click()
    page.locator('#reset-btn').click()
    page.wait_for_function('window.auditShareCancelled === true')
    assert page.evaluate('ChecklistApp.getState().ledger.length') == 4

    # The successful path keeps a verified local recovery copy.
    page.evaluate("""Object.defineProperty(navigator, 'share', {value: () => Promise.resolve()})""")
    page.locator('#reset-btn').click()
    page.wait_for_function('ChecklistApp.getState().ledger.length === 0')
    assert page.evaluate("""JSON.parse(localStorage.getItem('birth-bag-checklist:before-reset')).ledger.find(entry => entry.id === 'fixture').amount""") == 1000


def offline(browser):
    context = browser.new_context(viewport={'width': 390, 'height': 844})
    page = context.new_page()
    context.route('**/*', lambda route: route.continue_() if route.request.url.startswith(URL) else route.abort())
    page.goto(URL + 'robots.txt')
    page.evaluate("caches.open('other-local-app')")
    page.goto(URL)
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    assert page.evaluate("caches.has('other-local-app')")
    context.set_offline(True)
    page.goto(URL)
    page.locator('#view-portal').wait_for()
    context.close()


class ServerHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


if __name__ == '__main__':
    REPORT.mkdir(exist_ok=True)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(ServerHandler, directory=ROOT))
    Thread(target=server.serve_forever, daemon=True).start()
    URL = f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as playwright:
        import os
        options = {'executable_path': os.environ['LUCKYBBU_CHROME_PATH']} if os.environ.get('LUCKYBBU_CHROME_PATH') else {}
        browser = playwright.chromium.launch(args=['--no-sandbox'], **options)
        context = browser.new_context(viewport={'width': 390, 'height': 844}, timezone_id='Asia/Seoul', service_workers='block')
        context.route('**/*', lambda route: route.continue_() if route.request.url.startswith(URL) else route.abort())
        context.tracing.start(screenshots=True, snapshots=True, sources=False)
        page = context.new_page()
        page.clock.install(time='2026-12-20T07:00:00Z')
        page.add_init_script("document.addEventListener('DOMContentLoaded', () => { const css = document.createElement('style'); css.textContent = '#toast{display:none!important}'; document.head.appendChild(css); })")
        try:
            checks(page)
            offline(browser)
        except Exception:
            page.screenshot(path=REPORT / 'failure.png')
            context.tracing.stop(path=REPORT / 'failure.zip')
            raise
        else:
            context.tracing.stop()
            print('PASS: core UI, backup cancellation and recovery, two-device balances, offline shell and scoped caches')
