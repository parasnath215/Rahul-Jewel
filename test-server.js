const http = require('http');
const app = require('./server');

const TEST_PORT = 3001;

function request(method, path, body = null, customHeaders = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: TEST_PORT,
      path: path,
      method: method,
      headers: { ...customHeaders }
    };

    let postData = null;
    if (body) {
      postData = typeof body === 'string' ? body : JSON.stringify(body);
      if (!options.headers['Content-Type']) {
        options.headers['Content-Type'] = 'application/json';
      }
      options.headers['Content-Length'] = Buffer.byteLength(postData);
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data
        });
      });
    });

    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

async function runTests() {
  console.log('=== STARTING RAHUL JEWELLERS FULL TEST SUITE ===');
  const server = app.listen(TEST_PORT);

  try {
    // 1. Test Home page
    let res = await request('GET', '/');
    console.log(`[TEST 1] GET / => Status ${res.statusCode} | Contains RAHUL JEWELLERS: ${res.body.includes('RAHUL JEWELLERS')}`);
    if (res.statusCode !== 200) throw new Error('Home page failed');

    // 2. Test Category Pages
    const categories = ['bracelets', 'bangles', 'rings', 'earrings', 'studs', 'chains', 'necklaces', 'fancy-chains'];
    for (const cat of categories) {
      res = await request('GET', `/collections/${cat}`);
      console.log(`[TEST] GET /collections/${cat} => Status ${res.statusCode} | Contains VIEW ITEM: ${res.body.includes('VIEW ITEM')}`);
      if (res.statusCode !== 200) throw new Error(`Category ${cat} failed`);
    }

    // 2a. Verify /collections/necklaces and /collections/fancy-chains use their respective banners
    res = await request('GET', '/collections/necklaces');
    if (!res.body.includes('/assets/Banners/Necklaces.png') || !res.body.includes('/assets/Mobile%20Banners/Necklaces.png')) {
      throw new Error('/collections/necklaces did not render Necklaces desktop/mobile banners');
    }
    res = await request('GET', '/collections/fancy-chains');
    if (!res.body.includes('/assets/Banners/Fancy%20Chains.png') || !res.body.includes('/assets/Mobile%20Banners/Fancy%20Chains.png')) {
      throw new Error('/collections/fancy-chains did not render Fancy Chains desktop/mobile banners');
    }

    // 2b. Test About Us page
    res = await request('GET', '/about');
    console.log(`[TEST] GET /about => Status ${res.statusCode} | Contains About Us: ${res.body.includes('About Us')}`);
    if (res.statusCode !== 200) throw new Error('About page failed');

    res = await request('GET', '/about.html');
    console.log(`[TEST] GET /about.html => Status ${res.statusCode} | Redirects to: ${res.headers.location}`);
    if (res.statusCode !== 301) throw new Error('Redirect /about.html failed');

    // 2c. Test Contact Us page
    res = await request('GET', '/contact');
    console.log(`[TEST] GET /contact => Status ${res.statusCode} | Contains Store Address: ${res.body.includes('Store Address')}`);
    if (res.statusCode !== 200) throw new Error('Contact page failed');

    res = await request('GET', '/contact.html');
    console.log(`[TEST] GET /contact.html => Status ${res.statusCode} | Redirects to: ${res.headers.location}`);
    if (res.statusCode !== 301) throw new Error('Redirect /contact.html failed');

    // 2d. Test Product Detail page
    res = await request('GET', '/product');
    console.log(`[TEST] GET /product => Status ${res.statusCode} | Contains The Royal Noor: ${res.body.includes('The Royal Noor')}`);
    if (res.statusCode !== 200) throw new Error('Product page failed');

    res = await request('GET', '/product.html');
    console.log(`[TEST] GET /product.html => Status ${res.statusCode} | Redirects to: ${res.headers.location}`);
    if (res.statusCode !== 301) throw new Error('Redirect /product.html failed');

    res = await request('GET', '/product/the-royal-noor-polki-choker');
    console.log(`[TEST] GET /product/:slug => Status ${res.statusCode} | Contains Hallmarked 916: ${res.body.includes('Hallmarked 916')}`);
    if (res.statusCode !== 200) throw new Error('Product slug page failed');

    // 2e. Test Metal Rates page (both /metal-rates and legacy /gold-rates)
    res = await request('GET', '/metal-rates');
    console.log(`[TEST] GET /metal-rates => Status ${res.statusCode} | Contains ALL METAL RATES: ${res.body.includes('ALL METAL RATES')}`);
    if (res.statusCode !== 200 || !res.body.includes('Metal Rates') || !res.body.includes('https://www.google.com/maps/embed') || res.body.includes('contact_map.png')) {
      throw new Error('Metal Rates page or embedded map check failed');
    }

    res = await request('GET', '/gold-rates');
    console.log(`[TEST] GET /gold-rates => Status ${res.statusCode} | Contains ALL METAL RATES: ${res.body.includes('ALL METAL RATES')}`);
    if (res.statusCode !== 200) throw new Error('Gold Rates legacy route failed');

    res = await request('GET', '/gold-rates.html');
    console.log(`[TEST] GET /gold-rates.html => Status ${res.statusCode} | Redirects to: ${res.headers.location}`);
    if (res.statusCode !== 301) throw new Error('Redirect /gold-rates.html failed');

    // 3. Test Redirect Aliases
    res = await request('GET', '/bracelets');
    console.log(`[TEST] GET /bracelets => Status ${res.statusCode} | Redirects to: ${res.headers.location}`);
    if (res.statusCode !== 301) throw new Error('Redirect /bracelets failed');

    // 4. Test Catalog API
    res = await request('GET', '/api/catalog');
    const catalogData = JSON.parse(res.body);
    console.log(`[TEST] GET /api/catalog => Status ${res.statusCode} | Categories count: ${catalogData.totalCategories}`);
    if (catalogData.totalCategories !== 8) throw new Error('Catalog API failed');

    // 5. Test Live Cached Rates API
    res = await request('GET', '/api/rates');
    const ratesData = JSON.parse(res.body);
    console.log(`[TEST] GET /api/rates => Status ${res.statusCode} | Featured 24K 10G: ${ratesData.featured.gold24k_10g.value} | Rows: ${ratesData.allMetalRates.length}`);
    if (ratesData.allMetalRates.length !== 6) throw new Error('Rates API metal rows count mismatch');

    // ==========================================
    // ADMIN PANEL & AUTHENTICATION TESTS
    // ==========================================
    console.log('\n--- ADMIN AUTHENTICATION TESTS ---');

    // 6. Test Unauthenticated /admin -> Redirects to /admin/login
    res = await request('GET', '/admin');
    console.log(`[ADMIN TEST 1] GET /admin (unauthenticated) => Status ${res.statusCode} | Location: ${res.headers.location}`);
    if (res.statusCode !== 302 || res.headers.location !== '/admin/login') {
      throw new Error('Unauthenticated /admin did not redirect to /admin/login');
    }

    // 7. Test GET /admin/login
    res = await request('GET', '/admin/login');
    console.log(`[ADMIN TEST 2] GET /admin/login => Status ${res.statusCode} | Contains Showroom Admin: ${res.body.includes('Showroom Admin')}`);
    if (res.statusCode !== 200) throw new Error('GET /admin/login failed');

    // 8. Test POST /admin/login with invalid password
    res = await request('POST', '/admin/login', { username: 'admin', password: 'wrongpassword' }, { 'Accept': 'application/json' });
    console.log(`[ADMIN TEST 3] POST /admin/login (bad password) => Status ${res.statusCode}`);
    if (res.statusCode !== 401) throw new Error('Bad login should return 401');

    // 9. Test POST /admin/login with valid credentials
    res = await request('POST', '/admin/login', { username: 'admin', password: 'rahul1989' }, { 'Accept': 'application/json' });
    console.log(`[ADMIN TEST 4] POST /admin/login (valid) => Status ${res.statusCode}`);
    if (res.statusCode !== 200) throw new Error('Valid login failed');
    const loginJson = JSON.parse(res.body);
    if (!loginJson.token) throw new Error('No token returned in login');

    // Extract cookie from Set-Cookie header
    const setCookie = res.headers['set-cookie'];
    const adminCookie = setCookie ? setCookie[0].split(';')[0] : `rj_admin_token=${loginJson.token}`;
    console.log(`[ADMIN AUTH] Received cookie: ${adminCookie.substring(0, 30)}...`);

    // 10. Test GET /admin with valid cookie -> Should return 200 and dashboard HTML
    res = await request('GET', '/admin', null, { 'Cookie': adminCookie });
    console.log(`[ADMIN TEST 5] GET /admin (authenticated) => Status ${res.statusCode} | Contains Board Rates: ${res.body.includes('Board Rates Configuration')}`);
    if (res.statusCode !== 200 || !res.body.includes('Board Rates Configuration')) {
      throw new Error('Authenticated GET /admin failed to load dashboard');
    }

    // ==========================================
    // ADMIN INQUIRIES API TESTS
    // ==========================================
    console.log('\n--- ADMIN INQUIRIES MANAGEMENT TESTS ---');

    // 11. Test Public POST /api/inquiry (Submitting a customer lead)
    const testCustomer = {
      name: 'Princess Ananya Singh',
      phone: '+91 9988776655',
      email: 'ananya.singh@royalheirloom.in',
      productTitle: 'The Noor Polki Choker Suite',
      message: 'Requesting a private VIP preview at the Hazratganj showroom.'
    };
    res = await request('POST', '/api/inquiry', testCustomer);
    const inqRes = JSON.parse(res.body);
    console.log(`[ADMIN TEST 6] POST /api/inquiry => Status ${res.statusCode} | Inquiry ID: ${inqRes.inquiryId}`);
    if (!inqRes.success || !inqRes.inquiryId) throw new Error('Customer inquiry creation failed');
    const createdId = inqRes.inquiryId;

    // 12. Test GET /admin/api/inquiries (Verify lead appears in Admin Console)
    res = await request('GET', '/admin/api/inquiries', null, { 'Cookie': adminCookie });
    const inqListRes = JSON.parse(res.body);
    console.log(`[ADMIN TEST 7] GET /admin/api/inquiries => Status ${res.statusCode} | Total Inquiries: ${inqListRes.count}`);
    const foundInq = inqListRes.inquiries.find(i => i.id === createdId);
    if (!foundInq) throw new Error(`Created inquiry ${createdId} not found in admin list`);
    console.log(`[ADMIN TEST 7b] Verified newly submitted lead in Admin: ${foundInq.name} (${foundInq.productTitle})`);

    // 13. Test PUT /admin/api/inquiries/:id (Update lead status and notes)
    res = await request('PUT', `/admin/api/inquiries/${createdId}`, {
      status: 'contacted',
      notes: 'VIP concierge appointment scheduled for Saturday 4 PM.'
    }, { 'Cookie': adminCookie });
    const updateRes = JSON.parse(res.body);
    console.log(`[ADMIN TEST 8] PUT /admin/api/inquiries/:id => Status ${res.statusCode} | New Status: ${updateRes.inquiry.status}`);
    if (updateRes.inquiry.status !== 'contacted' || !updateRes.inquiry.notes.includes('VIP concierge')) {
      throw new Error('Inquiry status update failed');
    }

    // 14. Test GET /admin/api/inquiries/export (CSV export)
    res = await request('GET', '/admin/api/inquiries/export', null, { 'Cookie': adminCookie });
    console.log(`[ADMIN TEST 9] GET /admin/api/inquiries/export => Status ${res.statusCode} | Content-Type: ${res.headers['content-type']}`);
    if (res.statusCode !== 200 || !res.body.includes('Princess Ananya Singh')) {
      throw new Error('CSV export failed or missing customer lead');
    }

    // ==========================================
    // ADMIN LIVE GOLD RATES MANAGEMENT TESTS
    // ==========================================
    console.log('\n--- ADMIN LIVE GOLD RATES TESTS ---');

    // 15. Test POST /admin/api/rates with Manual Override Rates
    const testManualGold1g = 13500; // Yields 1,35,000 for 10g
    const testManualSil1g = 175;     // Yields 1,75,000 for 1kg
    const testManualPlat1g = 5200;
    const testNotice = 'Diwali Exclusive Festive Rate';

    res = await request('POST', '/admin/api/rates', {
      mode: 'manual',
      gold24k_1g: testManualGold1g,
      silver_1g: testManualSil1g,
      platinum_1g: testManualPlat1g,
      customDateDisplay: testNotice
    }, { 'Cookie': adminCookie });
    const manualRatesRes = JSON.parse(res.body);
    console.log(`[ADMIN TEST 10] POST /admin/api/rates (manual) => Status ${res.statusCode} | Mode: ${manualRatesRes.config.mode} | 24K 10G: ${manualRatesRes.rates.featured.gold24k_10g.value}`);
    if (manualRatesRes.rates.featured.gold24k_10g.value !== '1,35,000') {
      throw new Error('Manual rates calculation mismatch');
    }

    // 16. Verify Public /api/rates now serves the Showroom Manual Override instantly
    res = await request('GET', '/api/rates');
    const publicRates = JSON.parse(res.body);
    console.log(`[ADMIN TEST 11] GET /api/rates (public check) => 24K 10G: ${publicRates.featured.gold24k_10g.value} | Mode: ${publicRates.mode} | Title Date: ${publicRates.pageTitleDate}`);
    if (publicRates.featured.gold24k_10g.value !== '1,35,000' || publicRates.pageTitleDate !== testNotice) {
      throw new Error('Public rates did not reflect showroom manual override');
    }

    // 17. Reset to Automatic Live Market Feed
    res = await request('POST', '/admin/api/rates', { mode: 'auto' }, { 'Cookie': adminCookie });
    const resetRes = JSON.parse(res.body);
    console.log(`[ADMIN TEST 12] POST /admin/api/rates (reset to auto) => Status ${res.statusCode} | Mode: ${resetRes.config.mode}`);
    if (resetRes.config.mode !== 'auto') throw new Error('Failed to reset to auto mode');

    // 18. Verify Public /api/rates reflects auto live feed
    res = await request('GET', '/api/rates');
    const autoPublicRates = JSON.parse(res.body);
    console.log(`[ADMIN TEST 13] GET /api/rates after reset => Mode: ${autoPublicRates.mode}`);
    if (autoPublicRates.mode !== 'auto') throw new Error('Public rates mode is not auto after reset');

    // 19. Cleanup: Delete test inquiry
    res = await request('DELETE', `/admin/api/inquiries/${createdId}`, null, { 'Cookie': adminCookie });
    console.log(`[ADMIN TEST 14] DELETE /admin/api/inquiries/:id => Status ${res.statusCode}`);
    if (res.statusCode !== 200) throw new Error('Inquiry deletion failed');

    // ==========================================
    // ADMIN PRODUCT CATALOG MANAGEMENT TESTS
    // ==========================================
    console.log('\n--- ADMIN PRODUCT CATALOG MANAGEMENT TESTS ---');

    // Test 14a. GET /admin/api/products
    res = await request('GET', '/admin/api/products', null, { 'Cookie': adminCookie });
    const prodList = JSON.parse(res.body);
    console.log(`[PROD TEST 1] GET /admin/api/products => Status ${res.statusCode} | Total Products: ${prodList.count}`);
    if (res.statusCode !== 200 || !prodList.success || prodList.count < 100) {
      throw new Error(`Product list check failed, expected >= 100 products, got ${prodList.count}`);
    }

    // Test 14b. GET /admin/api/products?category=earrings (Verify 16 earrings)
    res = await request('GET', '/admin/api/products?category=earrings', null, { 'Cookie': adminCookie });
    const earList = JSON.parse(res.body);
    console.log(`[PROD TEST 2] GET /admin/api/products?category=earrings => Status ${res.statusCode} | Earrings Count: ${earList.count}`);
    if (earList.count !== 16 || !earList.products[0].image.includes('product')) {
      throw new Error(`Earrings category count mismatch: expected 16, got ${earList.count}`);
    }

    // Test 14c. POST /admin/api/products (Create test product)
    const newTestProd = {
      id: 'RJ-TEST-99',
      categoryKey: 'earrings',
      title: 'Solitaire Test Drop Earrings',
      purity: '22K BIS Hallmarked Gold',
      diamonds: '1.20 ct Natural Certified Diamonds',
      weight: '12.40 gms',
      cert: 'BIS 100% Certified & SGL Verified',
      image: '/assets/Earrings/product(1).png',
      tags: ['diamond', 'gold']
    };
    res = await request('POST', '/admin/api/products', newTestProd, { 'Cookie': adminCookie });
    const createProdRes = JSON.parse(res.body);
    console.log(`[PROD TEST 3] POST /admin/api/products => Status ${res.statusCode} | Created: ${createProdRes.product.id}`);
    if (res.statusCode !== 200 || !createProdRes.success || createProdRes.product.id !== 'RJ-TEST-99') {
      throw new Error('Create product failed');
    }

    // Test 14d. PUT /admin/api/products/:id (Update product details & image)
    res = await request('PUT', '/admin/api/products/RJ-TEST-99', {
      title: 'Updated Solitaire Test Drop Earrings',
      weight: '13.10 gms',
      image: '/assets/Earrings/product(2).png'
    }, { 'Cookie': adminCookie });
    const updateProdRes = JSON.parse(res.body);
    console.log(`[PROD TEST 4] PUT /admin/api/products/RJ-TEST-99 => Status ${res.statusCode} | Updated Title: ${updateProdRes.product.title}`);
    if (updateProdRes.product.title !== 'Updated Solitaire Test Drop Earrings' || updateProdRes.product.image !== '/assets/Earrings/product(2).png') {
      throw new Error('Update product failed');
    }

    // Test 14e. DELETE /admin/api/products/:id (Delete test product)
    res = await request('DELETE', '/admin/api/products/RJ-TEST-99', null, { 'Cookie': adminCookie });
    const delProdRes = JSON.parse(res.body);
    console.log(`[PROD TEST 5] DELETE /admin/api/products/RJ-TEST-99 => Status ${res.statusCode} | Success: ${delProdRes.success}`);
    if (res.statusCode !== 200 || !delProdRes.success) {
      throw new Error('Delete product failed');
    }

    // Test 14f. POST /admin/api/products/sync-static
    res = await request('POST', '/admin/api/products/sync-static', null, { 'Cookie': adminCookie });
    const syncRes = JSON.parse(res.body);
    console.log(`[PROD TEST 6] POST /admin/api/products/sync-static => Status ${res.statusCode} | Synced Files: ${Object.keys(syncRes.results).length}`);
    if (res.statusCode !== 200 || !syncRes.success) {
      throw new Error('Sync static HTML failed');
    }

    // ==========================================
    // ADMIN CATEGORY MANAGEMENT & STOREFRONT SUBNAV/MAP TESTS
    // ==========================================
    console.log('\n--- CATEGORY MANAGEMENT & SUBNAV / MAP TESTS ---');

    // Test 15a. Subnav present & clickable links on every non-homepage storefront page (removed from /)
    const homeRes = await request('GET', '/');
    if (homeRes.body.includes('class="subnav-section"')) {
      throw new Error('Subnav section should be removed from homepage /');
    }
    const storefrontPages = ['/about', '/contact', '/metal-rates', '/product', '/collections/bracelets', '/collections/all?filter=gold'];
    for (const pg of storefrontPages) {
      res = await request('GET', pg);
      if (res.statusCode !== 200) throw new Error(`Page ${pg} returned ${res.statusCode}`);
      if (!res.body.includes('href="/collections/all?filter=gold"') || !res.body.includes('href="/collections/earrings"')) {
        throw new Error(`Clickable subnav links missing on ${pg}`);
      }
    }
    console.log(`[SUBNAV TEST] Verified clickable subnav links across all ${storefrontPages.length} storefront pages`);

    // Test 15b. Contact page embeds Google Maps iframe instead of static image
    res = await request('GET', '/contact');
    if (!res.body.includes('https://www.google.com/maps/embed') || res.body.includes('contact_map.png')) {
      throw new Error('Contact page did not embed Google Maps iframe or still contains contact_map.png');
    }
    console.log(`[MAP TEST] Verified Google Maps iframe embedded on /contact`);

    // Test 15c. Category CRUD & product connection
    res = await request('GET', '/admin/api/categories', null, { 'Cookie': adminCookie });
    const catListRes = JSON.parse(res.body);
    if (res.statusCode !== 200 || catListRes.count < 8) {
      throw new Error('GET /admin/api/categories failed');
    }
    console.log(`[CAT TEST 1] GET /admin/api/categories => Count: ${catListRes.count}`);

    // Create new category
    res = await request('POST', '/admin/api/categories', {
      key: 'test-pendants',
      heading: 'Test Diamond Pendants',
      prefix: 'RJ-TP',
      description: 'Test pendants category'
    }, { 'Cookie': adminCookie });
    const catCreateRes = JSON.parse(res.body);
    if (res.statusCode !== 200 || !catCreateRes.success || catCreateRes.category.key !== 'test-pendants') {
      throw new Error('POST /admin/api/categories failed');
    }
    console.log(`[CAT TEST 2] POST /admin/api/categories => Created: ${catCreateRes.category.key}`);

    // Connect a product to the new category
    res = await request('POST', '/admin/api/products', {
      categoryKey: 'test-pendants',
      title: 'Test Solitaire Pendant',
      purity: '18K Gold',
      diamonds: '0.50 ct VVS',
      weight: '4.20 gms'
    }, { 'Cookie': adminCookie });
    const catProdRes = JSON.parse(res.body);
    if (res.statusCode !== 200 || !catProdRes.product.id.startsWith('RJ-TP-')) {
      throw new Error('Failed to create product connected to new category with dynamic prefix');
    }
    const createdCatProdId = catProdRes.product.id;
    console.log(`[CAT TEST 3] Created connected product ${createdCatProdId} in test-pendants`);

    // Verify storefront route /collections/test-pendants renders the connected product
    res = await request('GET', '/collections/test-pendants');
    if (res.statusCode !== 200 || !res.body.includes('Test Solitaire Pendant')) {
      throw new Error('Storefront /collections/test-pendants did not render connected product');
    }
    console.log(`[CAT TEST 4] Verified /collections/test-pendants renders connected product`);

    // Update category heading and verify connected product heading updates
    res = await request('PUT', '/admin/api/categories/test-pendants', {
      heading: 'Royal Test Pendants'
    }, { 'Cookie': adminCookie });
    if (res.statusCode !== 200) throw new Error('PUT /admin/api/categories/test-pendants failed');
    res = await request('GET', `/admin/api/products/${createdCatProdId}`, null, { 'Cookie': adminCookie });
    const updatedConnectedProd = JSON.parse(res.body).product;
    if (updatedConnectedProd.categoryHeading !== 'Royal Test Pendants') {
      throw new Error('Connected product categoryHeading did not sync after category update');
    }
    console.log(`[CAT TEST 5] Verified connected product categoryHeading synced to "${updatedConnectedProd.categoryHeading}"`);

    // Verify deleting category with connected product is blocked (400)
    res = await request('DELETE', '/admin/api/categories/test-pendants', null, { 'Cookie': adminCookie });
    if (res.statusCode !== 400) {
      throw new Error(`Expected 400 when deleting category with connected product, got ${res.statusCode}`);
    }
    console.log(`[CAT TEST 6] Verified category deletion is blocked while products are connected`);

    // Delete connected product, then delete category
    await request('DELETE', `/admin/api/products/${createdCatProdId}`, null, { 'Cookie': adminCookie });
    res = await request('DELETE', '/admin/api/categories/test-pendants', null, { 'Cookie': adminCookie });
    if (res.statusCode !== 200) throw new Error('Failed to delete empty category');
    console.log(`[CAT TEST 7] Deleted connected product and cleaned up test-pendants category`);

    // 20. Test GET /admin/logout
    res = await request('GET', '/admin/logout');
    console.log(`[ADMIN TEST 15] GET /admin/logout => Status ${res.statusCode} | Location: ${res.headers.location}`);
    if (res.statusCode !== 302 || res.headers.location !== '/admin/login') {
      throw new Error('Logout failed to redirect to /admin/login');
    }

    console.log('\n=======================================================');
    console.log('  ALL TESTS (STOREFRONT + ADMIN PANEL + RATES) PASSED!  ');
    console.log('=======================================================');
  } catch (err) {
    console.error('Test failed with error:', err);
    process.exitCode = 1;
  } finally {
    server.close();
  }
}

runTests();
