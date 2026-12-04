import { test, expect, type Page } from '@playwright/test';

async function signUp(page: Page, name = 'Bạn Demo') {
  const email = `${crypto.randomUUID()}@example.com`;
  await page.goto('/');
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await page.getByLabel('Tên hiển thị').fill(name);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Demo-password-123!');
  await page.getByLabel('Xác nhận mật khẩu').fill('Demo-password-123!');
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Chào mừng/ })).toBeVisible();
  return email;
}

test('registration uses backend sessions and task API without a demo shortcut', async ({ page }) => {
  const apiRequests: string[] = [];
  page.on('request', (request) => { if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url()); });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Vào xem bản demo', exact: true })).toHaveCount(0);
  await signUp(page);
  await page.getByRole('button', { name: 'Thêm công việc', exact: true }).click();
  await page.getByLabel('Tiêu đề').fill('Công việc trên trình duyệt');
  await page.getByRole('button', { name: 'Lưu công việc' }).click();
  await expect(page.getByRole('region', { name: 'Danh sách công việc', exact: true }).getByRole('heading', { name: 'Công việc trên trình duyệt' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: /Chào mừng/ })).toBeVisible();
  expect(apiRequests.some((url) => url.includes('/api/auth/sign-up/email'))).toBe(true);
  expect(apiRequests.some((url) => url.includes('/api/tasks'))).toBe(true);
});

test('registration, persistent task CRUD, search and logout work in the browser', async ({ page }) => {
  await signUp(page);
  const list = page.getByRole('region', { name: 'Danh sách công việc', exact: true });
  await page.getByRole('button', { name: 'Thêm công việc', exact: true }).click();
  await page.getByLabel('Tiêu đề').fill('  Chuẩn bị giao diện  ');
  await page.getByLabel('Mô tả').fill('Kiểm tra bản WEB');
  await page.getByLabel('Ngày đến hạn').fill('2020-01-01');
  await page.getByRole('button', { name: 'Lưu công việc' }).click();
  await expect(list.getByRole('heading', { name: 'Chuẩn bị giao diện', exact: true })).toBeVisible();
  await page.reload();
  await page.getByLabel('Tìm công việc').fill('bản web');
  await expect(list.getByRole('heading', { name: 'Chuẩn bị giao diện', exact: true })).toBeVisible();
  await page.getByLabel('Lọc theo hạn').selectOption('overdue');
  await list.getByRole('button', { name: 'Hoàn thành Chuẩn bị giao diện' }).click();
  await expect(list.getByRole('heading', { name: 'Chuẩn bị giao diện', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Bỏ lọc', exact: true }).click();
  await page.getByLabel('Lọc theo trạng thái').selectOption('done');
  await list.getByRole('button', { name: 'Sửa Chuẩn bị giao diện' }).click();
  await page.getByLabel('Tiêu đề').fill('Đã sửa trên web');
  await page.getByLabel('Ngày đến hạn').fill('');
  await page.getByRole('button', { name: 'Lưu công việc' }).click();
  await list.getByRole('button', { name: 'Xóa Đã sửa trên web' }).click();
  await page.getByRole('button', { name: 'Xác nhận xóa' }).click();
  await expect(list.getByRole('heading', { name: 'Đã sửa trên web' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Đăng nhập', exact: true })).toBeVisible();
});

test('server accounts show separate task lists without storing credentials in browser storage', async ({ page }) => {
  await signUp(page, 'Người A');
  await page.getByRole('button', { name: 'Thêm công việc', exact: true }).click();
  await page.getByLabel('Tiêu đề').fill('Chỉ thuộc A');
  await page.getByRole('button', { name: 'Lưu công việc' }).click();
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await signUp(page, 'Người B');
  await expect(page.getByRole('heading', { name: 'Chỉ thuộc A' })).toHaveCount(0);
  const persisted = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(persisted).not.toContain('Demo-password-123!');
});

test('mobile form supports keyboard focus and Escape without overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUp(page);
  const trigger = page.getByRole('button', { name: 'Thêm công việc', exact: true });
  await trigger.click();
  await expect(page.getByLabel('Tiêu đề')).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('signin validates credentials and uses a session cookie when remember is unchecked', async ({ page, context }) => {
  const email = await signUp(page);
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Incorrect-password');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('không đúng');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Demo-password-123!');
  await page.getByLabel('Ghi nhớ đăng nhập').uncheck();
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Chào mừng/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: /Chào mừng/ })).toBeVisible();
  const sessionCookie = (await context.cookies()).find((cookie) => cookie.name.includes('session_token'));
  expect(sessionCookie?.httpOnly).toBe(true);
  expect(sessionCookie?.expires).toBe(-1);
  const secondTab = await context.newPage();
  await secondTab.goto('/');
  await expect(secondTab.getByRole('heading', { name: /Chào mừng/ })).toBeVisible();
  await context.clearCookies();
  await secondTab.reload();
  await expect(secondTab.getByRole('heading', { name: 'Đăng nhập', exact: true })).toBeVisible();
});

test('a failed API write keeps the task form and retry saves it', async ({ page }) => {
  await signUp(page);
  await page.getByRole('button', { name: 'Thêm công việc', exact: true }).click();
  await page.getByLabel('Tiêu đề').fill('Công việc chưa lưu');
  await page.route('**/api/tasks', (route) => route.request().method() === 'POST'
    ? route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'UNAVAILABLE', message: 'Không lưu được công việc.' } }) })
    : route.continue());
  await page.getByRole('button', { name: 'Lưu công việc' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Không lưu được');
  await expect(page.getByLabel('Tiêu đề')).toHaveValue('Công việc chưa lưu');
  await page.unroute('**/api/tasks');
  await page.getByRole('button', { name: 'Lưu công việc' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Danh sách công việc', exact: true }).getByRole('heading', { name: 'Công việc chưa lưu' })).toBeVisible();
});

test('failed filter requests do not show tasks from the previous filter and retry works', async ({ page }) => {
  await signUp(page);
  await page.getByRole('button', { name: 'Thêm công việc', exact: true }).click();
  await page.getByLabel('Tiêu đề').fill('Việc chưa hoàn thành');
  await page.getByRole('button', { name: 'Lưu công việc' }).click();
  const list = page.getByRole('region', { name: 'Danh sách công việc', exact: true });
  await expect(list.getByRole('heading', { name: 'Việc chưa hoàn thành' })).toBeVisible();
  await page.route('**/api/tasks?status=done', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'UNAVAILABLE', message: 'Không tải được công việc.' } }) }));
  await page.getByLabel('Lọc theo trạng thái').selectOption('done');
  await expect(page.getByRole('alert')).toContainText('Không tải được');
  await expect(list.getByRole('heading', { name: 'Việc chưa hoàn thành' })).toHaveCount(0);
  await page.unroute('**/api/tasks?status=done');
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(list.getByRole('heading', { name: 'Việc chưa hoàn thành' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Bỏ lọc', exact: true }).click();
  await expect(list.getByRole('heading', { name: 'Việc chưa hoàn thành' })).toBeVisible();
});

test('old browser demo data is preserved and cannot establish a server session', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('cloudtask.demo.data.v1', 'saved-browser-data');
    localStorage.setItem('cloudtask.demo.session.v1', 'old-browser-session');
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Đăng nhập', exact: true })).toBeVisible();
  await signUp(page);
  expect(await page.evaluate(() => localStorage.getItem('cloudtask.demo.data.v1'))).toBe('saved-browser-data');
  expect(await page.evaluate(() => localStorage.getItem('cloudtask.demo.session.v1'))).toBe('old-browser-session');
});

test('background session failures preserve unsubmitted form input', async ({ page }) => {
  await signUp(page);
  await page.getByRole('button', { name: 'Thêm công việc', exact: true }).click();
  await page.getByLabel('Tiêu đề').fill('Bản nháp đang nhập');
  await page.route('**/api/auth/get-session', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Temporary failure' }) }));
  const refresh = page.waitForResponse((response) => response.url().includes('/api/auth/get-session') && response.status() === 503);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await (await refresh).finished();
  await page.waitForLoadState('networkidle');
  await expect(page.getByLabel('Tiêu đề')).toHaveValue('Bản nháp đang nhập');
});
