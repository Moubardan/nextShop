import {
    List,
    Datagrid,
    TextField,
    BooleanField,
    EditButton,
    DeleteWithConfirmButton,
    BooleanInput,
    TextInput,
    FilterButton,
    TopToolbar,
    CreateButton,
    usePermissions,
    BulkDeleteWithConfirmButton,
    FunctionField,
} from 'react-admin';

const orderFilters = [
    <TextInput label="User ID" source="userId" />,
    <BooleanInput label="Paid" source="paid" />,
];

function ListActions() {
    const { permissions } = usePermissions();
    return (
        <TopToolbar>
            <FilterButton />
            {permissions === 'ADMIN' && <CreateButton />}
        </TopToolbar>
    );
}

function BulkActions() {
    const { permissions } = usePermissions();
    if (permissions !== 'ADMIN') return null;
    return <BulkDeleteWithConfirmButton mutationMode="pessimistic" />;
}

export const OrderList = (props: any) => (
    <List
        {...props}
        filters={orderFilters}
        actions={<ListActions />}
        sort={{ field: 'id', order: 'ASC' }}
        perPage={25}
    >
        <Datagrid rowClick="edit" bulkActionButtons={<BulkActions />}>
            <TextField source="id" label="Order ID" />
            <TextField source="userId" label="User ID" />
            <FunctionField
                label="Amount"
                render={(record: any) => record ? `$${Number(record.amount).toFixed(2)}` : null}
            />
            <FunctionField
                label="Paid"
                render={(record: any) =>
                    record ? (
                        <span style={{
                            color: record.paid ? '#16a34a' : '#dc2626',
                            fontWeight: 600,
                            fontSize: '0.78rem',
                        }}>
                            {record.paid ? 'Paid' : 'Unpaid'}
                        </span>
                    ) : null
                }
            />
            <EditButton />
            <DeleteWithConfirmButton />
        </Datagrid>
    </List>
);

export default OrderList;
