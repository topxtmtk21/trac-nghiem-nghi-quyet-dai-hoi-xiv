// Netlify Edge Function: Khóa mật khẩu toàn trang phía server
// Chỉ kích hoạt khi biến môi trường SITE_PASSWORD được thiết lập trên Netlify Dashboard.
const COOKIE_NAME = 'nq14_site_auth';

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getCookie(req, name) {
  const raw = req.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return '';
}

function loginPage(errorMsg = '') {
  return new Response(
    `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Đăng nhập - Trắc nghiệm Nghị quyết Đại hội XIV</title>
  <style>
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #F3F4F6; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: #1F2937; }
    .box { width: 100%; max-width: 360px; background: #FFF; padding: 28px 24px; border-radius: 16px; box-shadow: 0 10px 30px rgba(0,0,0,0.08); }
    h1 { margin: 0 0 8px; font-size: 18px; color: #B91C1C; text-align: center; }
    p { margin: 0 0 18px; font-size: 13px; color: #6B7280; text-align: center; }
    input { width: 100%; box-sizing: border-box; padding: 11px 12px; border: 1px solid #D1D5DB; border-radius: 10px; font-size: 14px; margin-bottom: 12px; }
    button { width: 100%; padding: 11px; border: none; border-radius: 10px; background: #B91C1C; color: #FFF; font-size: 14px; font-weight: 700; cursor: pointer; }
    .err { color: #B91C1C; font-size: 12.5px; margin-bottom: 10px; text-align: center; }
  </style>
</head>
<body>
  <form class="box" method="POST">
    <h1>Nghị quyết Đại hội XIV</h1>
    <p>Vui lòng nhập mật khẩu truy cập nội bộ</p>
    ${errorMsg ? `<div class="err">${errorMsg}</div>` : ''}
    <input type="password" name="password" placeholder="Nhập mật khẩu..." required autofocus />
    <button type="submit">Truy cập ứng dụng</button>
  </form>
</body>
</html>`,
    { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }
  );
}

export default async (request, context) => {
  const expected = Netlify.env.get('SITE_PASSWORD');
  if (!expected) {
    return context.next();
  }

  const expectedToken = await sha256Hex('nq14-gate:' + expected);
  if (getCookie(request, COOKIE_NAME) === expectedToken) {
    return context.next();
  }

  if (request.method === 'POST') {
    const form = await request.formData().catch(() => null);
    const pwd = form ? String(form.get('password') || '') : '';
    if (pwd === expected) {
      return new Response(null, {
        status: 303,
        headers: {
          Location: new URL(request.url).pathname || '/',
          'Set-Cookie': `${COOKIE_NAME}=${expectedToken}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800`,
        },
      });
    }
    return loginPage('Mật khẩu không đúng. Vui lòng thử lại.');
  }

  return loginPage();
};
