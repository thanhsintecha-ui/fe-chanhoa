import { useEffect } from "react";
import type { TableColumnsType } from "antd";
import { Alert, Form } from "antd";

import AppFilter, {
  AppFilterField,
} from "../../../../components/common/AppFilter";

import AppSelect from "../../../../components/common/AppSelect";
import AppSearch from "../../../../components/common/AppSearch";
import AppDateRangePicker from "../../../../components/common/AppDateRangePicker";

import PlaylistUsedNews from "../../../../components/playlists/PlaylistUsedNews/PlaylistUsedNews";

import { useActionPanel } from "../../../../contexts/ActionPanelContext";

import type { FacilityPlaylistNews } from "../../types/facilityPlaylistNews.types";

interface FacilityPlaylistUsedNewsProps {
  playlistId: string;
}

const allOptions = [{ label: "Tất cả", value: "all" }];

const columns: TableColumnsType<FacilityPlaylistNews> = [
  {
    title: "Mã bản tin",
    dataIndex: "code",
    key: "code",
    width: 110,
    ellipsis: true,
  },
  {
    title: "Tiêu đề",
    dataIndex: "title",
    key: "title",
    width: 190,
    ellipsis: true,
  },
  {
    title: "Loại bản tin",
    dataIndex: "newsType",
    key: "newsType",
    width: 115,
  },
  {
    title: "Trạng thái duyệt",
    dataIndex: "approvalStatus",
    key: "approvalStatus",
    width: 130,
  },
  {
    title: "Trạng thái phát",
    dataIndex: "broadcastStatus",
    key: "broadcastStatus",
    width: 125,
  },
  {
    title: "Kiểu lặp",
    dataIndex: "repeatType",
    key: "repeatType",
    width: 135,
  },
  {
    title: "Ngày phát",
    key: "broadcastDate",
    width: 145,
  },
  {
    title: "Giờ phát",
    dataIndex: "broadcastTime",
    key: "broadcastTime",
    width: 160,
  },
  {
    title: "Cơ sở phát",
    dataIndex: "facilityName",
    key: "facilityName",
    width: 150,
    ellipsis: true,
  },
  {
    title: "Người tạo",
    dataIndex: "createdBy",
    key: "createdBy",
    width: 130,
    ellipsis: true,
  },
  {
    title: "Hành động",
    key: "actions",
    width: 100,
    align: "right",
  },
];

function FacilityPlaylistUsedNews({
  playlistId,
}: FacilityPlaylistUsedNewsProps) {
  const { setActions } = useActionPanel();

  useEffect(() => {
    setActions([]);

    return () => {
      setActions([]);
    };
  }, [setActions]);

  const filters = (
    <AppFilter showActions={false} gap={10}>
      <AppFilterField width="13%">
        <Form.Item label="Loại bản tin">
          <AppSelect width="100%" value="all" options={allOptions} disabled />
        </Form.Item>
      </AppFilterField>

      <AppFilterField width="13%">
        <Form.Item label="Trạng thái duyệt">
          <AppSelect width="100%" value="all" options={allOptions} disabled />
        </Form.Item>
      </AppFilterField>

      <AppFilterField width="13%">
        <Form.Item label="Trạng thái phát">
          <AppSelect width="100%" value="all" options={allOptions} disabled />
        </Form.Item>
      </AppFilterField>

      <AppFilterField width="13%">
        <Form.Item label="Kiểu lặp">
          <AppSelect width="100%" value="all" options={allOptions} disabled />
        </Form.Item>
      </AppFilterField>

      <AppFilterField width="25%">
        <Form.Item label="Thời gian bắt đầu phát">
          <AppDateRangePicker
            width="100%"
            value={[null, null]}
            onChange={() => {}}
            disabled
          />
        </Form.Item>
      </AppFilterField>

      <AppFilterField width="19%">
        <Form.Item label="Từ khóa">
          <AppSearch
            width="100%"
            value=""
            onChange={() => {}}
            placeholder="Nhập mã hoặc tiêu đề bản tin"
            disabled
          />
        </Form.Item>
      </AppFilterField>
    </AppFilter>
  );

  return (
    <>
      <Alert
        type="info"
        showIcon
        message="Chưa hỗ trợ truy vấn bản tin sử dụng danh sách phát."
        description="Dữ liệu sẽ được hiển thị khi API liên kết bản tin với danh sách phát được bổ sung."
        style={{ marginBottom: 16 }}
      />

      <PlaylistUsedNews<FacilityPlaylistNews>
        tableKey={playlistId}
        data={[]}
        columns={columns}
        selectedRowKeys={[]}
        onSelectionChange={() => {}}
        filters={filters}
      />
    </>
  );
}

export default FacilityPlaylistUsedNews;
