
import {
    Edit,
    SimpleForm,
    TextInput,
    SelectInput,
    usePermissions,
    SaveButton,
    Toolbar,
    DeleteWithConfirmButton,
    required,
    email,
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

const EditToolbar = () => {
    const { permissions } = usePermissions();
    return (
        <Toolbar sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <SaveButton />
            {permissions === 'ADMIN' && <DeleteWithConfirmButton redirect="list" />}
        </Toolbar>
    );
};

export const UserEdit = () => {
    const { permissions } = usePermissions();
    const isAdmin = permissions === 'ADMIN';

    return (
        <Edit>
            <SimpleForm toolbar={<EditToolbar />}>
                <TextInput source="name" validate={required()} fullWidth />
                <TextInput source="email" validate={[required(), email()]} fullWidth />
                <SelectInput
                    source="status"
                    choices={statusChoices}
                    validate={required()}
                />
                {isAdmin && (
                    <SelectInput
                        source="role"
                        choices={roleChoices}
                        validate={required()}
                    />
                )}
            </SimpleForm>
        </Edit>
    );
};

export default UserEdit;
