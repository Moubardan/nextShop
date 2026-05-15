import {
    Edit,
    SimpleForm,
    TextInput,
    BooleanInput,
    NumberInput,
    SaveButton,
    Toolbar,
    usePermissions,
} from 'react-admin';

const EditToolbar = () => (
    <Toolbar sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <SaveButton />
    </Toolbar>
);

export const OrderEdit = () => {
    const { permissions } = usePermissions();
    const isAdmin = permissions === 'ADMIN';

    return (
        <Edit>
            <SimpleForm toolbar={<EditToolbar />}>
                <TextInput source="id" disabled fullWidth />
                <TextInput source="userId" label="User ID" disabled fullWidth />
                <NumberInput source="amount" disabled={!isAdmin} fullWidth />
                <BooleanInput source="paid" label="Paid" />
            </SimpleForm>
        </Edit>
    );
};

export default OrderEdit;
