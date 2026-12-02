export const SORT_OPTIONS = [
  { value: 'default', label: 'Sắp xếp: Mặc định' },
  { value: 'price-asc', label: 'Giá: Thấp đến cao' },
  { value: 'price-desc', label: 'Giá: Cao đến thấp' },
  { value: 'rating-desc', label: 'Đánh giá cao nhất' },
  { value: 'name-asc', label: 'Tên: A đến Z' },
];

export const VALID_SORT_VALUES = new Set(SORT_OPTIONS.map((option) => option.value));

export default function ProductSort({ value, onChange }) {
  return (
    <select
      className="input"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-label="Sắp xếp sản phẩm"
    >
      {SORT_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
