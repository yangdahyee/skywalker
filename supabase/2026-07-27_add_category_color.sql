-- 이미 todo_schema.sql을 실행해서 테이블이 있는 경우에만 실행하는 추가 마이그레이션
-- 카테고리별로 색상을 지정할 수 있도록 컬럼 추가 (nullable이라 기존 데이터는 그대로 유지되고,
-- 프론트에서는 color가 없으면 이름 해시 기반 색상으로 자동 대체됨)

alter table todo_categories add column color text;
