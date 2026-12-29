import { chromium } from 'playwright'

const baseURL = process.env.ATL_BASE_URL ?? 'http://127.0.0.1:5173/'
const staticPreview = process.env.ATL_STATIC_PREVIEW === 'true'
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  colorScheme: 'light',
  reducedMotion: 'reduce',
})
const page = await context.newPage()
const errors = []

page.on('console', (message) => {
  if (message.location().url.endsWith('/api/session') && message.text().includes('401')) return
  if (message.type() === 'error') errors.push(`console: ${message.text()}`)
})
page.on('pageerror', (error) => errors.push(`page: ${error.message}`))

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

try {
  const response = await page.goto(baseURL, { waitUntil: 'networkidle' })
  assert(response?.ok(), `首页响应异常：${response?.status()}`)
  if (!staticPreview) {
    const unauthenticated = await context.request.get(new URL('/api/course', baseURL).href)
    assert(unauthenticated.status() === 401, '课程 API 要求有效会话')
    await page.getByRole('heading', { name: '登录学习环境' }).waitFor()
    await page.screenshot({ path: '/tmp/atl-login.png', fullPage: true })
    await page.getByLabel('用户名').fill(process.env.ATL_ADMIN_USERNAME ?? 'admin')
    await page.locator('#password').fill('wrong-password')
    await page.getByRole('button', { name: /进入实验室/ }).click()
    await page.getByRole('alert').filter({ hasText: '用户名或密码错误' }).waitFor()
    assert(process.env.ATL_ADMIN_PASSWORD, '请设置用于浏览器验收的 ATL_ADMIN_PASSWORD')
    await page.locator('#password').fill(process.env.ATL_ADMIN_PASSWORD)
    await page.getByRole('button', { name: /进入实验室/ }).click()
    await page.getByRole('heading', { name: /从服务申请到/ }).waitFor()
    assert((await context.cookies()).find((cookie) => cookie.name === 'atl_session')?.httpOnly, '会话 cookie 缺少 HttpOnly')
  }
  await page.getByRole('heading', { name: /从服务申请到/ }).waitFor()
  assert((await page.locator('body').innerText()).length > 500, '首页内容为空或过短')
  assert(await page.locator('.module-list button').count() === 18, '课程导航不是 18 个模块')
  await page.locator('.course-diagram').first().waitFor()
  assert(await page.locator('.vite-error-overlay').count() === 0, '检测到 Vite 错误覆盖层')
  assert(await page.locator('.course-diagram .diagram-track').first().count() === 1, '架构图缺少流程轨道')
  await page.locator('.course-diagram').first().screenshot({ path: '/tmp/atl-architecture-light.png' })
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: '/tmp/atl-overview-desktop.png' })
  assert(await page.locator('.hero-photo').evaluate((photo) => photo.complete && photo.naturalWidth > 0), '首页主图读取失败')

  await page.getByRole('button', { name: '双环境实战 Lab' }).click()
  await page.getByRole('heading', { level: 1, name: '双环境实战 Lab' }).waitFor()
  assert((await page.locator('.markdown-body').innerText()).includes('CREATE → VERIFY → EXERCISE → BREAK → DESTROY'), '双环境 Lab 手册未正确加载')

  await page.getByRole('button', { name: '实验目录', exact: true }).click()
  await page.getByRole('heading', { name: '实验目录', exact: true }).waitFor()
  assert(await page.locator('.lab-list button').count() === 27, '实验目录不是 27 项')
  await page.getByLabel('查找实验').fill('no-lab-for-this-query')
  await page.getByRole('button', { name: '清除筛选' }).click()
  assert(await page.locator('.lab-list button').count() === 27, '清除筛选后实验列表没有恢复')
  await page.getByLabel('查找实验').fill('Outbox')
  await page.locator('.lab-list button').getByText(/Outbox/).click()
  await page.getByRole('button', { name: 'AWS', exact: true }).click()
  await page.locator('.markdown-body h3#aws').waitFor()
  assert(await page.locator('.markdown-body h3#本机-vm').count() === 0, '环境切换仍展示另一条路线')
  await page.getByRole('button', { name: '标记实验完成' }).click()
  await page.getByRole('button', { name: '已完成实验' }).waitFor()
  await page.screenshot({ path: '/tmp/atl-lab-desktop.png' })

  await page.getByRole('button', { name: '落地项目实践', exact: true }).click()
  await page.getByRole('heading', { level: 1, name: '落地项目实践' }).waitFor()
  await page.screenshot({ path: '/tmp/atl-project-desktop.png' })
  await page.getByRole('link', { name: '项目 A：边缘路由发布台' }).click()
  await page.getByRole('heading', { level: 1, name: '项目 A：边缘路由发布台' }).waitFor()
  await page.getByRole('link', { name: 'Lab 16B', exact: true }).click()
  await page.waitForURL(/#\/lab-16b$/)
  await page.getByRole('heading', { level: 1, name: '发布中断后恢复' }).waitFor()

  await page.locator('.module-list button').nth(4).click()
  await page.waitForURL(/#\/module-4$/)
  await page.getByRole('heading', { level: 1, name: /Envoy/ }).waitFor()
  assert(await page.locator('.code-block').count() > 0, 'Module 4 缺少命令或配置代码块')

  const tocLink = page.locator('.toc a').nth(2)
  await tocLink.click()
  await page.waitForTimeout(300)
  assert(new URL(page.url()).hash === '#/module-4', '文内标题定位破坏了课程路由')
  assert(await page.evaluate(() => window.scrollY > 100), '文内标题没有滚动到目标位置')

  await page.getByRole('button', { name: /搜索模块/ }).click()
  await page.getByRole('textbox', { name: '搜索课程内容' }).fill('xDS NACK')
  await page.locator('.search-results button').first().waitFor()
  assert(await page.locator('.search-results button').count() > 0, '全文搜索没有返回结果')
  await page.keyboard.press('Escape')
  assert(await page.locator('.search-dialog').count() === 0, 'ESC 没有关闭搜索框')

  await page.getByRole('button', { name: '标记为已完成' }).click()
  assert(await page.getByRole('button', { name: '已完成本模块' }).count() === 1, '学习进度按钮未更新')
  assert((await page.evaluate(() => localStorage.getItem('atl-completed-modules'))) === '["module-4"]', '学习进度未持久化')

  await page.getByRole('button', { name: '切换到深色模式' }).click()
  assert(await page.locator('html').getAttribute('data-theme') === 'dark', '深色模式未生效')
  await page.waitForTimeout(100)
  const darkColors = await page.evaluate(() => ({
    body: getComputedStyle(document.body).color,
    heading: getComputedStyle(document.querySelector('.markdown-body .anchored-heading')).color,
    textVariable: getComputedStyle(document.documentElement).getPropertyValue('--text').trim(),
  }))
  assert(darkColors.heading === darkColors.body, `深色模式标题对比度异常：${JSON.stringify(darkColors)}`)
  assert(darkColors.textVariable === '#e7efe4', `深色主题变量未更新：${JSON.stringify(darkColors)}`)
  assert(darkColors.body === 'rgb(231, 239, 228)', `深色正文颜色未应用：${JSON.stringify(darkColors)}`)
  await page.screenshot({ path: '/tmp/atl-module-dark.png', fullPage: false })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('button', { name: '打开课程目录' }).click()
  assert(await page.locator('.course-nav.is-open').count() === 1, '移动端课程抽屉未打开')
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), '移动端存在横向溢出')
  await page.screenshot({ path: '/tmp/atl-mobile-menu.png', fullPage: false })

  await page.locator('.mobile-nav-head').getByRole('button', { name: '关闭课程目录' }).click()
  await page.getByRole('link', { name: /EDGE SYSTEMS/ }).click()
  await page.getByRole('heading', { name: /从服务申请到/ }).waitFor()
  await page.screenshot({ path: '/tmp/atl-overview-mobile.png' })
  if (!staticPreview) {
    await page.getByRole('button', { name: '退出登录' }).click()
    await page.getByRole('heading', { name: '登录学习环境' }).waitFor()
    assert(!(await context.cookies()).some((cookie) => cookie.name === 'atl_session'), '退出后登录会话仍然存在')
    const afterLogout = await context.request.get(new URL('/api/course', baseURL).href)
    assert(afterLogout.status() === 401, '退出后仍可访问课程 API')
  }

  if (errors.length) throw new Error(`浏览器运行时错误：\n${errors.join('\n')}`)
  console.log(`浏览器验收通过：${staticPreview ? '公开预览' : '登录、Cookie 会话、课程 API、退出'}，实验目录、环境切换、进度和移动端导航。`)
  console.log('截图：/tmp/atl-login.png, /tmp/atl-overview-desktop.png, /tmp/atl-architecture-light.png, /tmp/atl-module-dark.png, /tmp/atl-mobile-menu.png')
} finally {
  await browser.close()
}
