

import {
    Create,
    SimpleForm,
    TextInput,
    SelectInput,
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

export const UserCreate = () => (
    <Create>
        <SimpleForm>
            <TextInput source="name" validate={required()} fullWidth />
            <TextInput source="email" validate={[required(), email()]} fullWidth />
            <TextInput source="password" type="password" validate={required()} fullWidth />
            <SelectInput source="status" choices={statusChoices} defaultValue="ACTIVE" />
            <SelectInput source="role" choices={roleChoices} defaultValue="USER" />
        </SimpleForm>
    </Create>
);

export default UserCreate;
