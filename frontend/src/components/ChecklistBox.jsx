// Một mục checklist: ô tick + tên mục; mục đã xong thì gạch ngang chữ, mờ đi và hiện giờ hoàn thành.
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { formatDateTime } from '../constants.js';

// Gạch ngang và làm mờ nhãn khi ô tick đang được chọn (chỉ áp trong khung của mục này)
const DONE_STYLE = '[&_.astryx-checkbox-input:has(input:checked)_.astryx-field-label]:line-through [&_.astryx-checkbox-input:has(input:checked)_.astryx-field-label]:text-(--color-text-secondary)';

export default function ChecklistBox({ item, onToggle, disabled }) {
  return (
    <div className={DONE_STYLE}>
      <CheckboxInput
        label={item.ten_muc}
        description={item.da_xong && item.xong_luc ? `xong lúc ${formatDateTime(item.xong_luc)}` : undefined}
        value={Boolean(item.da_xong)}
        isDisabled={disabled}
        onChange={(checked) => onToggle(item, checked)}
      />
    </div>
  );
}
