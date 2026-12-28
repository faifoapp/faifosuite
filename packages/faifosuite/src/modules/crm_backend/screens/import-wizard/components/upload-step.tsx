import { DropZone, Field, FormGrid, Section, Stack, Surface } from 'faifo-design'
import { fieldError, say } from '../../../import/model.ts'
import type { ScreenModel } from '../../../import/model.ts'
import type { UploadValues } from '../page.tsx'

/** Step 1: a file or pasted cells. The browser cannot keep a chosen file, so a refusal names it. */
export const UploadStep = ({ vm, typed }: { vm: ScreenModel; typed: UploadValues }) => (
  <Surface
    body={
      <Section
        title={say(vm, 'Chọn dữ liệu khách hàng', 'Choose customer data')}
        description={say(
          vm,
          'Dữ liệu được lưu thành bản nháp để bạn kiểm tra trước khi nhập.',
          'Data is saved as a draft for review before import.',
        )}
        body={
          <Stack
            items={[
              <DropZone
                id="import-file"
                name="file"
                label={say(vm, 'File khách hàng', 'Customer file')}
                accept=".csv,.tsv,.xlsx"
                error={fieldError(vm, 'file')}
                help={
                  typed.filename
                    ? say(vm, `Chọn lại file: ${typed.filename}`, `Choose the file again: ${typed.filename}`)
                    : say(
                        vm,
                        'CSV, TSV hoặc XLSX · tối đa 10 MB, 20.000 dòng',
                        'CSV, TSV or XLSX · up to 10 MB and 20,000 rows',
                      )
                }
              />,
              <FormGrid
                columns={2}
                items={[
                  <Field
                    id="import-paste"
                    name="paste"
                    label={say(vm, 'Hoặc dán bảng tính', 'Or paste spreadsheet cells')}
                    type="textarea"
                    rows={6}
                    span="full"
                    value={typed.paste}
                    help={say(vm, 'Dán cả dòng tên cột.', 'Include the header row.')}
                  />,
                  <Field
                    id="import-name"
                    name="name"
                    label={say(vm, 'Tên lô', 'Batch name')}
                    value={typed.name}
                    maxLength={240}
                    error={fieldError(vm, 'name')}
                    help={say(vm, 'Để trống để dùng tên file.', 'Leave empty to use the file name.')}
                    placeholder={say(vm, 'Ví dụ: Hội chợ tháng 10', 'For example: October event')}
                  />,
                  <Field
                    id="import-header"
                    name="header"
                    label={say(vm, 'Dòng đầu là tên cột', 'First row contains column names')}
                    type="checkbox"
                    checked={typed.header}
                  />,
                ]}
              />,
            ]}
          />
        }
      />
    }
  />
)
