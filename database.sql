CREATE DATABASE IF NOT EXISTS weblab;

USE weblab;

CREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_name VARCHAR(255) NOT NULL,
  product_code VARCHAR(50) NOT NULL UNIQUE,
  category VARCHAR(100),
  description TEXT,
  price DECIMAL(10,2) NOT NULL CHECK (price >= 0),
  stock_quantity INT NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  manufacture_year INT
);
