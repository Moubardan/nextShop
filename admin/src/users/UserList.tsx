import {
    List,
    Datagrid,
    TextField,
    SelectField,
    EditButton,
    DeleteWithConfirmButton,
    TextInput,
    SelectInput,
    FilterButton,
    TopToolbar,
    CreateButton,
    usePermissions,
    BulkDeleteWithConfirmButton,
    FunctionField,
} from 'react-admin';

const statusChoices = [
    { id: 'ACTIVE', name: 'Active' },
    { id: 'PENDING', name: 'Pending' },
    { id: 'SUSPENDED', name: 'Suspended' },
];

const roleChoices = [
    { id: 'USER', name: 'User' },
    { id: 'ADMIN', name: 'Admin' },
    { id: 'MODERATOR', name: 'Moderator' },
];


const userFilters = [
    <TextInput label="Search name/email" source="q" alwaysOn />,
    <SelectInput label="Status" source="status" choices={statusChoices} />,
    <SelectInput label="Role" source="role" choices={roleChoices} />,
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

// Removed StatusColorField. Use FunctionField instead.

export const UserList = (props: any) => (
    <List
        {...props}
        filters={userFilters}
        actions={<ListActions />}
        sort={{ field: 'name', order: 'ASC' }}
        perPage={25}
    >
        <Datagrid rowClick="edit" bulkActionButtons={<BulkActions />}>
            <TextField source="name" />
            <TextField source="email" />
            <SelectField source="role" choices={roleChoices} />
            <FunctionField
                label="Status"
                render={record =>
                    record ? (
                        <span style={{
                            color: record.status === 'ACTIVE' ? '#16a34a'
                                : record.status === 'SUSPENDED' ? '#dc2626'
                                    : record.status === 'PENDING' ? '#ca8a04'
                                        : '#6b7280',
                            fontWeight: 600,
                            fontSize: '0.78rem'
                        }}>
                            {record.status}
                        </span>
                    ) : null
                }
            />
            <EditButton />
            <DeleteWithConfirmButton />
        </Datagrid>
    </List>
);

export default UserList;
