-- PostgreSQL Database Schema for BrandFlow
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'brand', -- 'brand' or 'creator'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS brands (
    id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    company_name VARCHAR(255) NOT NULL,
    contact_person VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    logo_url TEXT DEFAULT 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150',
    industry VARCHAR(100) DEFAULT '',
    website TEXT DEFAULT '',
    bio TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS influencers (
    id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    category VARCHAR(100) DEFAULT 'Lifestyle',
    followers INT DEFAULT 0,
    instagram VARCHAR(255) DEFAULT '',
    youtube VARCHAR(255) DEFAULT '',
    tiktok VARCHAR(255) DEFAULT '',
    location VARCHAR(255) DEFAULT 'Remote',
    avatar_url TEXT DEFAULT 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
    bio TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS campaigns (
    id SERIAL PRIMARY KEY,
    brand_id INT REFERENCES brands(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    product VARCHAR(255) NOT NULL,
    deliverable VARCHAR(255) NOT NULL,
    budget VARCHAR(100) NOT NULL,
    deadline DATE NOT NULL,
    category VARCHAR(100) NOT NULL,
    status VARCHAR(50) DEFAULT 'Active', -- 'Active', 'Draft', 'Completed', 'Closed'
    views INT DEFAULT 0,
    clicks INT DEFAULT 0,
    scheduled_date DATE,
    scheduled_time TIME,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS applications (
    id SERIAL PRIMARY KEY,
    campaign_id INT REFERENCES campaigns(id) ON DELETE CASCADE,
    influencer_id INT REFERENCES influencers(id) ON DELETE CASCADE,
    pitch TEXT,
    status VARCHAR(50) DEFAULT 'Pending', -- 'Pending', 'Accepted', 'Rejected'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(campaign_id, influencer_id)
);

CREATE TABLE IF NOT EXISTS submissions (
    id SERIAL PRIMARY KEY,
    campaign_id INT REFERENCES campaigns(id) ON DELETE CASCADE,
    influencer_id INT REFERENCES influencers(id) ON DELETE CASCADE,
    content_url TEXT NOT NULL,
    caption TEXT,
    status VARCHAR(50) DEFAULT 'Pending Review', -- 'Pending Review', 'Approved', 'Needs Changes'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    sender_id INT REFERENCES users(id) ON DELETE CASCADE,
    receiver_id INT REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
