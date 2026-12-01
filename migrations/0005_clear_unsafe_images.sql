-- Clear copyright-risk / publisher-scraped article images from D1
-- Safe hosts kept: Unsplash, Wikimedia, Pexels, Cloudinary (own), data: SVG

UPDATE articles
SET
  image_url = NULL,
  image_caption = COALESCE(image_caption, title) || ' — 9jaBeacon editorial card.',
  image_credit = '9jaBeacon Editorial Visual Desk',
  image_license = 'Editorial (own graphic)',
  updated_at = datetime('now')
WHERE image_url IS NOT NULL
  AND TRIM(image_url) != ''
  AND lower(image_url) NOT LIKE '%images.unsplash.com%'
  AND lower(image_url) NOT LIKE '%unsplash.com%'
  AND lower(image_url) NOT LIKE '%upload.wikimedia.org%'
  AND lower(image_url) NOT LIKE '%commons.wikimedia.org%'
  AND lower(image_url) NOT LIKE '%images.pexels.com%'
  AND lower(image_url) NOT LIKE '%pexels.com%'
  AND lower(image_url) NOT LIKE '%cloudinary.com%'
  AND lower(image_url) NOT LIKE 'data:image/%'
  AND lower(image_url) NOT LIKE '%9jabeacon%';

UPDATE articles
SET author_avatar = NULL
WHERE author_avatar IS NOT NULL
  AND TRIM(author_avatar) != ''
  AND lower(author_avatar) NOT LIKE '%images.unsplash.com%'
  AND lower(author_avatar) NOT LIKE '%upload.wikimedia.org%'
  AND lower(author_avatar) NOT LIKE '%images.pexels.com%'
  AND lower(author_avatar) NOT LIKE '%cloudinary.com%'
  AND lower(author_avatar) NOT LIKE 'data:image/%'
  AND lower(author_avatar) NOT LIKE '%9jabeacon%';

SELECT COUNT(*) AS remaining_with_image FROM articles WHERE image_url IS NOT NULL AND TRIM(image_url) != '';
