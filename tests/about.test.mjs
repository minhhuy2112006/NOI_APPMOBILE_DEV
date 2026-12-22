import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { topics, articles, searchOrganizations } from '../src/features/about/content.ts';

test('about has exactly nine unique destinations', () => {
  assert.deepEqual(topics.map(t => t.title), ['Về NOI', 'Sứ mệnh', 'Cách hoạt động', 'Tổ chức', 'Tác động cộng đồng', 'Cam kết minh bạch', 'Tham gia cùng NOI', 'Tin tức & câu chuyện', 'Tiêu chuẩn cộng đồng']);
  assert.equal(new Set(topics.map(t => t.id)).size, 9);
  const detail = fs.readFileSync('src/features/about/AboutDetailScreen.tsx', 'utf8');
  for (const topic of topics) assert.ok(detail.includes(topic.id), `${topic.id} chưa có màn hình`);
  assert.match(fs.readFileSync('src/app/about/[section].tsx', 'utf8'), /AboutDetailScreen/);
});
test('organization search ignores accents and combines with the category', () => {
  const items = [
    { name: 'Nhóm Mầm Xanh', description: 'Trồng cây', categories: ['Môi trường'] },
    { name: 'Bếp Chia Sẻ', description: null, categories: ['Cộng đồng', 'Giáo dục'] },
  ];
  const names = (query, category) => searchOrganizations(items, query, category).map(item => item.name);
  assert.deepEqual(names('mam xanh', 'Môi trường'), ['Nhóm Mầm Xanh']);
  assert.deepEqual(names('mam xanh', 'Giáo dục'), []);
  assert.deepEqual(names('  BEP ', ''), ['Bếp Chia Sẻ']);
  assert.equal(names('', '').length, 2);
});
test('editorial content includes four steps and five standards', () => {
  assert.deepEqual(articles['how-it-works'].map(p => p.title.split(' · ')[1]), ['Khám phá', 'Tham gia', 'Kết nối', 'Lan tỏa']);
  assert.deepEqual(articles.standards.map(p => p.title), ['Tôn trọng', 'Trung thực', 'Văn minh', 'An toàn', 'Trách nhiệm']);
});
