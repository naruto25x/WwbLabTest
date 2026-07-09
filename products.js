const express = require('express');
const mysql = require('mysql2/promise');

const router = express.Router();
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
});

const PAGE_SIZE = 10;
const YEAR = new Date().getFullYear();
const FIELDS = ['product_name', 'product_code', 'category', 'description', 'price', 'stock_quantity', 'manufacture_year'];

const RULES = {
  product_name: (v) => !v ? 'Product name is required.' : (v.length < 2 || v.length > 255) && 'Product name must be between 2 and 255 characters.',
  product_code: (v) => !v ? 'Product code is required.'
    : !/^[A-Za-z0-9-]{1,50}$/.test(v) && 'Product code must be 1-50 letters, numbers, or hyphens.',
  category: (v) => v.length > 100 && 'Category must be at most 100 characters.',
  description: () => false,
  price: (v) => v === '' ? 'Price is required.'
    : !/^\d+(\.\d{1,2})?$/.test(v.trim()) && 'Price must be a positive number with at most 2 decimal places.',
  stock_quantity: (v) => v === '' ? 'Stock quantity is required.'
    : !/^\d+$/.test(v.trim()) && 'Stock quantity must be a whole number ≥ 0.',
  manufacture_year: (v) => v && (!/^\d+$/.test(v.trim()) || v < 1900 || v > YEAR) && `Manufacture year must be between 1900 and ${YEAR}.`,
};

function validateProduct(body) {
  const data = {};
  const errors = {};
  for (const field of FIELDS) {
    data[field] = typeof body[field] === 'string' ? body[field].trim() : (body[field] || '');
    const error = RULES[field](data[field]);
    if (error) errors[field] = error;
  }
  return { data, errors };
}

function renderForm(res, status, { id, data, errors }) {
  res.status(status).render('products/form', {
    title: id ? 'Edit Product' : 'Add Product',
    formAction: id ? `/products/${id}?_method=PUT` : '/products',
    isEdit: Boolean(id),
    product: id ? { ...data, id } : data,
    errors,
  });
}

router.get('/', async (req, res, next) => {
  try {
    const search = (req.query.search || '').trim();
    const where = search ? ' WHERE product_name LIKE ? OR product_code LIKE ?' : '';
    const params = search ? [`%${search}%`, `%${search}%`] : [];

    const [[{ count }]] = await pool.query(`SELECT COUNT(*) AS count FROM products${where}`, params);
    const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
    const page = Math.min(Math.max(1, parseInt(req.query.page, 10) || 1), totalPages);

    const [products] = await pool.query(
      `SELECT * FROM products${where} ORDER BY id ASC LIMIT ? OFFSET ?`,
      [...params, PAGE_SIZE, (page - 1) * PAGE_SIZE]
    );

    res.render('products/index', {
      title: 'Products',
      products,
      count,
      pagination: {
        page,
        totalPages,
        hasPrev: page > 1,
        hasNext: page < totalPages,
        prevPage: page - 1,
        nextPage: page + 1,
        pages: Array.from({ length: totalPages }, (_, i) => ({ number: i + 1, active: i + 1 === page })),
        search,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/new', (req, res) => renderForm(res, 200, { data: {}, errors: {} }));

router.get('/:id/edit', async (req, res, next) => {
  try {
    const [[product]] = await pool.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (!product) return res.status(404).render('products/not-found', { title: 'Product Not Found' });
    renderForm(res, 200, { id: product.id, data: product, errors: {} });
  } catch (err) {
    next(err);
  }
});

async function saveProduct(req, res, next) {
  const id = req.params.id || null;
  try {
    const { data, errors } = validateProduct(req.body);

    if (!errors.product_code) {
      const [dupes] = await pool.query(
        `SELECT id FROM products WHERE product_code = ?${id ? ' AND id != ?' : ''}`,
        id ? [data.product_code, id] : [data.product_code]
      );
      if (dupes[0]) errors.product_code = 'This product code is already in use.';
    }

    if (Object.keys(errors).length > 0) return renderForm(res, 400, { id, data, errors });

    const values = [data.product_name, data.product_code, data.category || null, data.description || null, data.price, data.stock_quantity, data.manufacture_year || null];
    const [result] = id
      ? await pool.query(
          'UPDATE products SET product_name=?, product_code=?, category=?, description=?, price=?, stock_quantity=?, manufacture_year=? WHERE id=?',
          [...values, id]
        )
      : await pool.query(
          'INSERT INTO products (product_name, product_code, category, description, price, stock_quantity, manufacture_year) VALUES (?, ?, ?, ?, ?, ?, ?)',
          values
        );

    if (id && result.affectedRows === 0) return res.status(404).render('products/not-found', { title: 'Product Not Found' });
    res.redirect('/products');
  } catch (err) {
    next(err);
  }
}

router.post('/', saveProduct);
router.put('/:id', saveProduct);

router.delete('/:id', async (req, res, next) => {
  try {
    const [result] = await pool.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).render('products/not-found', { title: 'Product Not Found' });
    res.redirect('/products');
  } catch (err) {
    next(err);
  }
});

module.exports = { router, pool };
